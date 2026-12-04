# space.med · contratos

> ⚠ **Beta.** Las plantillas están **sin validar por abogado** y los documentos no tienen efectos jurídicos. Los contratos
> inteligentes de `sol/` están **SIN DESPLEGAR, SIN AUDITAR y sin compilar en esta máquina**. Dinero simulado.

## Contratos en texto (`plantillas.mjs`, `generador.mjs`)

Cuatro plantillas con cláusulas, cada una con su **fuente** y su **evidencia**: acuerdo de inversión, compromiso de aportación,
pacto de socios y mandato de servicios con el grupo space.med. Se rellenan con datos reales del estado: operación y dossier R04
(con su huella), configuración del puente de fondos (cuentas, garantías, comisiones, servicios del grupo), compromiso e inversor.

- **Versión y huella**: cada versión guarda su texto y su SHA-256; «regenerar» solo crea versión nueva si cambian los datos
  y entonces las firmas anteriores dejan de valer para ella (la versión firmada queda en el historial).
- **Estados**: borrador → pendiente de firma (lo emite la dirección) → firmado (todas las partes) · anulado.
- **Firmas de personas**: el inversor en la app con consentimiento expreso, con su sesión o con su billetera (EIP-191 sobre el
  texto exacto de la versión); la dirección registra la firma de las personas jurídicas con su referencia (notaría, protocolo).
  Un agente nunca firma. Todo deja asiento (`contrato.generado`, `.version`, `.emitido`, `.firma`, `.firmado`, `.anulado`).
- **Generación automática** por operación: mandato + pacto y, por cada compromiso firmado, su compromiso y su acuerdo.

## Contratos inteligentes (`sol/`)

- `ParticipacionesCUEVA.sol` — participaciones con permisos **estilo ERC-3643** (T-REX simplificado, sin ONCHAINID):
  registro de identidades (resumen del KYC), cumplimiento (tope de titulares y por inversor, países bloqueados, bloqueo durante
  la reflexión del ECSP), agentes de transmisión (emitir, amortizar, congelar, recuperar, transmisión forzada) y pausa.
- `CustodiaHitosCUEVA.sol` — custodia de un stablecoin con **liberación por hitos**: el **oráculo CUEVA** firma la evidencia
  (`keccak256(abi.encodePacked(custodia, chainid, hito, evidencia))`, EIP-191) y **una persona** con rol de aprobador aprueba;
  si vence el plazo o se cancela, reembolso pro rata de lo no liberado. Solo depositan identidades verificadas.

## Ejecución simulada (`simulador.mjs`)

Espejo en JS de los dos `.sol` (mismas reglas y eventos) con criptografía real (keccak-256, secp256k1, EIP-191) y **enlazado
con el puente de fondos**: los compromisos del tramo CAP se convierten en depósitos y participaciones; el oráculo solo
atestigua un hito cuando su **llamada de capital está conciliada**; la persona que lanza la simulación aprueba; se libera a la
sociedad del proyecto. Además comprueba que revierten: firma falsa del oráculo, liberar sin aprobar, transmitir a quien no tiene
KYC, transmitir en reflexión y aprobar sin ser el aprobador. La clave del oráculo de la simulación vive en
`datos/secretos/oraculo-cueva-sim.json` (sin valor). Cada simulación deja un asiento `contrato.simulacion` con la huella de sus eventos.

Siguiente paso antes de cualquier uso real: compilar con `solc` 0.8.24+, pruebas con Foundry, auditoría externa y análisis
jurídico (ECSP, MiCA, servicios de pago, Ley del Mercado de Valores para valores tokenizados).
