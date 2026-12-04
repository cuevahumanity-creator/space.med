// SPDX-License-Identifier: UNLICENSED
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  space.med · PARTICIPACIONES CON PERMISOS (estilo ERC-3643 / T-REX, simplificado)
//  ⚠ SIN DESPLEGAR · SIN AUDITAR · SIN COMPILAR EN ESTA MÁQUINA. Diseño de referencia para la beta: no lo uses con valor real.
//  La ejecución simulada equivalente está en contratos/simulador.mjs (mismas reglas, mismos eventos).
// ════════════════════════════════════════════════════════════════════════════════════════════════════════════════
//  Qué es: un token de participaciones de la Sociedad del Proyecto (decimales 0: 1 token = 1 participación) que solo pueden
//  tener inversores con identidad verificada (KYC) y cuyas transmisiones pasan por un módulo de cumplimiento:
//   · registro de identidades (como el IdentityRegistry de ERC-3643, sin ONCHAINID: un resumen del KYC de space.med);
//   · cumplimiento: tope de titulares, tope por inversor, países bloqueados y bloqueo durante la reflexión (ECSP art. 22);
//   · agentes (transfer agents): emiten, amortizan, congelan, recuperan y fuerzan transmisiones por orden judicial;
//   · pausa general. Todo emite eventos que el libro de space.med puede reconciliar.
//  Regla CUEVA: los agentes son PERSONAS (o cuentas que ellas controlan); ninguna IA tiene rol de agente.
pragma solidity ^0.8.24;

contract ParticipacionesCUEVA {
    // —— ERC-20 mínimo ——
    string public name;
    string public symbol;
    uint8 public constant decimals = 0;
    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    // —— roles ——
    address public propietario;                     // la dirección de la sociedad (multifirma en producción)
    mapping(address => bool) public esAgente;
    bool public pausado;

    // —— registro de identidades (KYC hecho por space.med; aquí solo su resumen) ——
    struct Identidad { bool verificada; uint16 pais; uint64 validaHasta; bytes32 resumenKyc; }
    mapping(address => Identidad) public identidad;

    // —— cumplimiento ——
    uint256 public maxTitulares;                    // 0 = sin tope
    uint256 public maxPorInversor;                  // 0 = sin tope (en participaciones)
    uint256 public titulares;
    mapping(uint16 => bool) public paisBloqueado;
    mapping(address => uint64) public bloqueadoHasta; // reflexión: no transmite hasta esa fecha
    mapping(address => bool) public congelada;
    mapping(address => uint256) public congeladas;    // participaciones congeladas parcialmente

    event AgenteCambiado(address indexed cuenta, bool activo);
    event IdentidadRegistrada(address indexed inversor, uint16 pais, uint64 validaHasta, bytes32 resumenKyc);
    event IdentidadBorrada(address indexed inversor);
    event Congelacion(address indexed cuenta, bool congelada, uint256 parcial);
    event Pausa(bool pausado);
    event TransmisionForzada(address indexed de, address indexed a, uint256 valor, bytes32 motivo);
    event Recuperacion(address indexed perdida, address indexed nueva, uint256 valor);
    event ReglasCambiadas(uint256 maxTitulares, uint256 maxPorInversor);

    error NoAutorizado();
    error Pausado();
    error NoCumple(string motivo);

    modifier soloPropietario() { if (msg.sender != propietario) revert NoAutorizado(); _; }
    modifier soloAgente() { if (!esAgente[msg.sender]) revert NoAutorizado(); _; }
    modifier activo() { if (pausado) revert Pausado(); _; }

    constructor(string memory _nombre, string memory _simbolo, uint256 _maxTitulares, uint256 _maxPorInversor) {
        name = _nombre; symbol = _simbolo; propietario = msg.sender;
        maxTitulares = _maxTitulares; maxPorInversor = _maxPorInversor;
        esAgente[msg.sender] = true; emit AgenteCambiado(msg.sender, true);
    }

    // —— administración ——
    function cambiarAgente(address cuenta, bool activo_) external soloPropietario { esAgente[cuenta] = activo_; emit AgenteCambiado(cuenta, activo_); }
    function cambiarReglas(uint256 _maxTitulares, uint256 _maxPorInversor) external soloPropietario { maxTitulares = _maxTitulares; maxPorInversor = _maxPorInversor; emit ReglasCambiadas(_maxTitulares, _maxPorInversor); }
    function bloquearPais(uint16 pais, bool bloqueado) external soloPropietario { paisBloqueado[pais] = bloqueado; }
    function pausar(bool p) external soloAgente { pausado = p; emit Pausa(p); }

    function registrarIdentidad(address inversor, uint16 pais, uint64 validaHasta, bytes32 resumenKyc) external soloAgente {
        identidad[inversor] = Identidad(true, pais, validaHasta, resumenKyc);
        emit IdentidadRegistrada(inversor, pais, validaHasta, resumenKyc);
    }
    function borrarIdentidad(address inversor) external soloAgente { delete identidad[inversor]; emit IdentidadBorrada(inversor); }
    function fijarBloqueo(address inversor, uint64 hasta) external soloAgente { bloqueadoHasta[inversor] = hasta; }
    function congelar(address cuenta, bool c) external soloAgente { congelada[cuenta] = c; emit Congelacion(cuenta, c, congeladas[cuenta]); }
    function congelarParcial(address cuenta, uint256 valor) external soloAgente { require(valor <= balanceOf[cuenta], "excede saldo"); congeladas[cuenta] = valor; emit Congelacion(cuenta, congelada[cuenta], valor); }

    // —— consultas de cumplimiento (como ICompliance.canTransfer + IdentityRegistry.isVerified) ——
    function verificado(address cuenta) public view returns (bool) {
        Identidad memory i = identidad[cuenta];
        return i.verificada && i.validaHasta >= block.timestamp && !paisBloqueado[i.pais];
    }
    function puedeTransmitir(address de, address a, uint256 valor) public view returns (bool, string memory) {
        if (pausado) return (false, "token en pausa");
        if (!verificado(a)) return (false, "destinatario sin identidad verificada");
        if (congelada[a]) return (false, "destinatario congelado");
        if (de != address(0)) {
            if (congelada[de]) return (false, "origen congelado");
            if (bloqueadoHasta[de] > block.timestamp) return (false, "en periodo de reflexion");
            if (balanceOf[de] < valor + congeladas[de]) return (false, "saldo libre insuficiente");
        }
        if (maxPorInversor != 0 && balanceOf[a] + valor > maxPorInversor) return (false, "supera el tope por inversor");
        if (maxTitulares != 0 && balanceOf[a] == 0 && titulares >= maxTitulares && !(de != address(0) && balanceOf[de] == valor)) return (false, "supera el tope de titulares");
        return (true, "");
    }

    // —— ERC-20 con cumplimiento ——
    function approve(address spender, uint256 valor) external returns (bool) { allowance[msg.sender][spender] = valor; emit Approval(msg.sender, spender, valor); return true; }
    function transfer(address a, uint256 valor) external activo returns (bool) { _transmitir(msg.sender, a, valor, true); return true; }
    function transferFrom(address de, address a, uint256 valor) external activo returns (bool) {
        uint256 al = allowance[de][msg.sender];
        require(al >= valor, "sin permiso suficiente");
        if (al != type(uint256).max) allowance[de][msg.sender] = al - valor;
        _transmitir(de, a, valor, true); return true;
    }

    // —— agentes ——
    function emitir(address a, uint256 valor) external soloAgente activo { _transmitir(address(0), a, valor, true); }
    function amortizar(address de, uint256 valor) external soloAgente {
        require(balanceOf[de] >= valor, "saldo insuficiente");
        _mover(de, address(0), valor);
    }
    function transmisionForzada(address de, address a, uint256 valor, bytes32 motivo) external soloAgente {
        require(verificado(a), "destinatario sin identidad verificada");
        require(balanceOf[de] >= valor, "saldo insuficiente");
        if (congeladas[de] > balanceOf[de] - valor) congeladas[de] = balanceOf[de] - valor;
        _mover(de, a, valor); emit TransmisionForzada(de, a, valor, motivo);
    }
    function recuperar(address perdida, address nueva) external soloAgente {
        require(verificado(nueva), "nueva cuenta sin identidad verificada");
        uint256 v = balanceOf[perdida];
        congeladas[nueva] = congeladas[perdida]; congeladas[perdida] = 0;
        _mover(perdida, nueva, v); emit Recuperacion(perdida, nueva, v);
    }

    function _transmitir(address de, address a, uint256 valor, bool comprobar) internal {
        if (comprobar) { (bool ok, string memory motivo) = puedeTransmitir(de, a, valor); if (!ok) revert NoCumple(motivo); }
        _mover(de, a, valor);
    }
    function _mover(address de, address a, uint256 valor) internal {
        if (de == address(0)) totalSupply += valor; else { balanceOf[de] -= valor; if (balanceOf[de] == 0 && valor > 0) titulares -= 1; }
        if (a == address(0)) totalSupply -= valor; else { if (balanceOf[a] == 0 && valor > 0) titulares += 1; balanceOf[a] += valor; }
        emit Transfer(de, a, valor);
    }
}
