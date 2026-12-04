# space.med · MCP del cliente

Cada inversor conecta **su** agente («dot») a space.med con un **token personal**. El agente puede leer, simular y proponer;
**nunca mueve dinero ni firma**: no existe ninguna herramienta para invertir, firmar, pagar ni transferir, y lo que propone lo
confirma la persona en la app (o lo aprueba la dirección, si va a Labs).

- Punto MCP: `POST http://127.0.0.1:8120/mcp` · JSON-RPC 2.0 con respuesta JSON (sin SSE) · `Authorization: Bearer smk_…`
- Métodos: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`. Versiones: 2025-06-18, 2025-03-26, 2024-11-05.
- El token se crea en la app (`POST /api/yo/agentes`, alcances `lectura` y `propuestas`) y solo se muestra **una vez**;
  del secreto se guarda la huella SHA-256. Caduca (90 días por defecto) y se revoca en la app o desde la consola.

## Herramientas

| Herramienta | Alcance | Qué hace |
|---|---|---|
| `mi_cartera` | lectura | Valor, invertido, devengado, posiciones, compromisos del puente, intereses y Labs |
| `oportunidades` | lectura | Operaciones reales (en estudio), tramos de demostración abiertos y vehículos de Labs |
| `novedades` | lectura | Feed con **acceso anticipado** a lanzamientos (ventana de 48 h por defecto) |
| `simular_operacion` | lectura | Motor del dossier R04 + reparto de space.med: CAP u OBR, escenarios y estrés |
| `simular_modelo` | lectura | Proyección de un modelo de Labs (club, hipoteca, opción, valor, circular) |
| `proponer_modelo` | propuestas | Crea un vehículo «propuesto» en Labs → cola de la dirección |
| `indicar_interes` | propuestas | Deja una **solicitud** de interés no vinculante que el inversor confirma en la app |
| `alertas` | lectura (crear/borrar: propuestas) | Avisos de precio (secundario), de hitos y de novedades |

Cada llamada deja un asiento `agente.herramienta` en el libro. Límite: 120 llamadas por minuto y token. Las peticiones con
cabecera `Origin` ajena a localhost o al propio host se rechazan (403).

## Conectar Claude Code

```powershell
claude mcp add --transport http spacemed http://127.0.0.1:8120/mcp --header "Authorization: Bearer smk_TU_TOKEN"
```

O con el puente stdio:

```powershell
claude mcp add spacemed -e SPACEMED_URL=http://127.0.0.1:8120/mcp -e SPACEMED_TOKEN=smk_TU_TOKEN -- node "C:\Users\Usuario\Desktop\space-med\mcp\spacemed-mcp.mjs"
```

## Conectar Claude Desktop

En `claude_desktop_config.json` (Configuración → Desarrollador → Editar configuración):

```json
{
  "mcpServers": {
    "spacemed": {
      "command": "node",
      "args": ["C:\\Users\\Usuario\\Desktop\\space-med\\mcp\\spacemed-mcp.mjs"],
      "env": { "SPACEMED_URL": "http://127.0.0.1:8120/mcp", "SPACEMED_TOKEN": "smk_TU_TOKEN" }
    }
  }
}
```

Reinicia Claude Desktop. El puente (`spacemed-mcp.mjs`, Node ≥ 20, sin dependencias) lee JSON-RPC por stdin, lo reenvía por
HTTP con el token y escribe la respuesta por stdout; sus registros van a stderr.

## Probar sin Claude: cliente MCP mínimo

```powershell
node mcp/cliente-minimo.mjs --url=http://127.0.0.1:8120/mcp --token=smk_TU_TOKEN --herramienta=mi_cartera
```

```powershell
node mcp/cliente-minimo.mjs --stdio --token=smk_TU_TOKEN --herramienta=simular_operacion --args={\"operacion\":\"BELLAVISTA\",\"importe\":50000}
```

`--stdio` arranca el puente y habla con él como Claude Desktop. Las pruebas `test/mcp.test.mjs` usan este mismo cliente.
