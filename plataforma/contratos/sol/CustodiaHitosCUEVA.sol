// SPDX-License-Identifier: UNLICENSED
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  space.med · CUSTODIA CON LIBERACIÓN POR HITOS validados por el ORÁCULO CUEVA
//  ⚠ SIN DESPLEGAR · SIN AUDITAR · SIN COMPILAR EN ESTA MÁQUINA. Diseño de referencia para la beta: no lo uses con valor real.
//  La ejecución simulada equivalente está en contratos/simulador.mjs (mismas reglas y la MISMA firma del oráculo:
//  keccak256(abi.encodePacked(custodia, chainid, hito, evidencia)) firmado con personal_sign / EIP-191).
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  Qué hace: los inversores depositan un stablecoin (p. ej. EURC) para la Sociedad del Proyecto; cada hito libera su porcentaje
//  a la cuenta de la sociedad solo si (1) el ORÁCULO CUEVA atestigua la evidencia (raíz de Merkle de las piezas, huella de la
//  certificación aprobada…) con su firma y (2) una PERSONA con rol de aprobador lo aprueba (regla CUEVA: la máquina propone,
//  la persona aprueba). Si vence el plazo o se cancela, cada inversor recupera su parte de lo no liberado.
//  Nota de diseño: en el modelo actual de space.med el dinero va directo a la cuenta bancaria de la sociedad (puente de fondos);
//  este contrato es la alternativa en cadena de esa cuenta bloqueada, para estudiar su viabilidad (ECSP, MiCA, servicios de pago).
pragma solidity ^0.8.24;

interface IERC20Min {
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
    function balanceOf(address who) external view returns (uint256);
}
interface IRegistroIdentidad { function verificado(address cuenta) external view returns (bool); }

contract CustodiaHitosCUEVA {
    IERC20Min public immutable activo;            // stablecoin (EURC)
    IRegistroIdentidad public immutable registro; // ParticipacionesCUEVA (solo depositan identidades verificadas)
    address public immutable sociedad;            // cuenta de la Sociedad del Proyecto (beneficiaria)
    address public oraculo;                       // firmante del oráculo CUEVA
    address public aprobador;                     // persona de la dirección (multifirma en producción)
    uint64 public immutable plazo;                // fecha límite para liberar todo

    struct Hito { string nombre; uint16 pctBps; bytes32 evidencia; bool atestado; bool aprobado; bool liberado; }
    Hito[] public hitos;

    mapping(address => uint256) public aportado;
    uint256 public totalAportado;
    uint256 public base;        // lo que se reparte por hitos (fijado al cerrar la captación)
    uint256 public liberado;
    bool public captacionCerrada;
    bool public cancelada;
    mapping(address => bool) public reembolsado;
    uint256 private cerrojo = 1;

    event Deposito(address indexed inversor, uint256 valor);
    event CaptacionCerrada(uint256 base);
    event HitoAtestado(uint256 indexed hito, bytes32 evidencia, address oraculo);
    event HitoAprobado(uint256 indexed hito, address aprobador);
    event Liberacion(uint256 indexed hito, address sociedad, uint256 valor);
    event Cancelacion(string motivo);
    event Reembolso(address indexed inversor, uint256 valor);

    error NoAutorizado();
    error Estado(string motivo);

    modifier soloAprobador() { if (msg.sender != aprobador) revert NoAutorizado(); _; }
    modifier sinReentrada() { require(cerrojo == 1, "reentrada"); cerrojo = 2; _; cerrojo = 1; }

    constructor(address _activo, address _registro, address _sociedad, address _oraculo, address _aprobador, uint64 _plazo, string[] memory nombres, uint16[] memory pctBps) {
        require(nombres.length == pctBps.length && nombres.length > 0, "hitos");
        uint256 suma;
        for (uint256 i = 0; i < nombres.length; i++) { hitos.push(Hito(nombres[i], pctBps[i], bytes32(0), false, false, false)); suma += pctBps[i]; }
        require(suma == 10000, "los hitos deben sumar 100 %");
        activo = IERC20Min(_activo); registro = IRegistroIdentidad(_registro); sociedad = _sociedad;
        oraculo = _oraculo; aprobador = _aprobador; plazo = _plazo;
    }

    function numeroHitos() external view returns (uint256) { return hitos.length; }

    // —— captación ——
    function depositar(uint256 valor) external sinReentrada {
        if (captacionCerrada || cancelada) revert Estado("captacion cerrada");
        require(registro.verificado(msg.sender), "identidad no verificada");
        require(valor > 0, "importe");
        require(activo.transferFrom(msg.sender, address(this), valor), "transferencia fallida");
        aportado[msg.sender] += valor; totalAportado += valor;
        emit Deposito(msg.sender, valor);
    }
    function cerrarCaptacion() external soloAprobador {
        if (captacionCerrada || cancelada) revert Estado("ya cerrada");
        captacionCerrada = true; base = totalAportado; emit CaptacionCerrada(base);
    }

    // —— oráculo CUEVA: firma EIP-191 sobre keccak256(abi.encodePacked(esta custodia, chainid, hito, evidencia)) ——
    function resumenAtestacion(uint256 i, bytes32 evidencia) public view returns (bytes32) {
        return keccak256(abi.encodePacked(address(this), block.chainid, i, evidencia));
    }
    function atestarHito(uint256 i, bytes32 evidencia, bytes calldata firma) external {
        if (!captacionCerrada || cancelada) revert Estado("custodia no activa");
        Hito storage h = hitos[i];
        if (h.atestado) revert Estado("ya atestado");
        require(evidencia != bytes32(0), "evidencia vacia");
        bytes32 d = keccak256(abi.encodePacked("\x19Ethereum Signed Message:\n32", resumenAtestacion(i, evidencia)));
        require(_recuperar(d, firma) == oraculo, "firma del oraculo no valida");
        h.evidencia = evidencia; h.atestado = true;
        emit HitoAtestado(i, evidencia, oraculo);
    }
    // —— la persona aprueba ——
    function aprobarHito(uint256 i) external soloAprobador {
        Hito storage h = hitos[i];
        if (!h.atestado) revert Estado("sin atestacion del oraculo");
        if (h.aprobado) revert Estado("ya aprobado");
        h.aprobado = true; emit HitoAprobado(i, msg.sender);
    }
    function liberar(uint256 i) external sinReentrada {
        Hito storage h = hitos[i];
        if (!h.aprobado || h.liberado || cancelada) revert Estado("no liberable");
        h.liberado = true;
        uint256 valor = (base * h.pctBps) / 10000;
        if (_todosLiberados()) valor = base - liberado; // el último hito se lleva el redondeo
        liberado += valor;
        require(activo.transfer(sociedad, valor), "transferencia fallida");
        emit Liberacion(i, sociedad, valor);
    }

    // —— cancelación y reembolso pro rata de lo no liberado ——
    function cancelar(string calldata motivo) external {
        if (cancelada) revert Estado("ya cancelada");
        if (msg.sender != aprobador && block.timestamp <= plazo) revert NoAutorizado();
        cancelada = true; emit Cancelacion(motivo);
    }
    function reembolsar() external sinReentrada {
        if (!cancelada) revert Estado("no cancelada");
        require(!reembolsado[msg.sender] && aportado[msg.sender] > 0, "nada que reembolsar");
        reembolsado[msg.sender] = true;
        uint256 total = captacionCerrada ? base : totalAportado;
        uint256 valor = (aportado[msg.sender] * (total - liberado)) / total;
        require(activo.transfer(msg.sender, valor), "transferencia fallida");
        emit Reembolso(msg.sender, valor);
    }

    function cambiarOraculo(address nuevo) external soloAprobador { oraculo = nuevo; }

    function _todosLiberados() internal view returns (bool) { for (uint256 k = 0; k < hitos.length; k++) if (!hitos[k].liberado) return false; return true; }
    function _recuperar(bytes32 d, bytes calldata f) internal pure returns (address) {
        require(f.length == 65, "firma de 65 bytes");
        bytes32 r = bytes32(f[0:32]); bytes32 s = bytes32(f[32:64]); uint8 v = uint8(f[64]);
        if (v < 27) v += 27;
        require(uint256(s) <= 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0, "s alta (EIP-2)");
        address a = ecrecover(d, v, r, s); require(a != address(0), "firma no valida");
        return a;
    }
}
