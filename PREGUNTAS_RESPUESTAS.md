# ❓ PREGUNTAS Y RESPUESTAS PARA LA SUSTENTACIÓN

Esta guía te prepara para las preguntas más comunes durante la defensa del proyecto.

---

## CATEGORÍA 1: CONCEPTOS FUNDAMENTALES

### P1: ¿Qué son los WebSockets y en qué se diferencian de HTTP?

**Respuesta:**
WebSocket es un protocolo de comunicación bidireccional y full-duplex sobre TCP que mantiene una conexión persistente entre cliente y servidor.

**Diferencias clave con HTTP:**
- **HTTP**: Unidireccional (cliente siempre inicia), efímero (cierra después de respuesta)
- **WebSocket**: Bidireccional (ambos pueden iniciar), persistente (conexión abierta)

**Tabla comparativa:**
```
┌──────────────┬─────────────────┬─────────────────┐
│ Aspecto      │ HTTP            │ WebSocket       │
├──────────────┼─────────────────┼─────────────────┤
│ Conexión     │ Nueva cada vez  │ Persistente     │
│ Dirección    │ Cliente→Servidor│ Bidireccional   │
│ Overhead     │ Alto (headers)  │ Bajo (frames)   │
│ Latencia     │ Alta            │ Muy baja        │
│ Push servidor│ No nativo       │ Nativo          │
└──────────────┴─────────────────┴─────────────────┘
```

---

### P2: ¿Por qué usar WebSockets en lugar de HTTP polling?

**Respuesta:**
HTTP polling requiere peticiones constantes al servidor para verificar nuevos datos, lo cual genera:
- ❌ Alta latencia (retraso hasta el próximo poll)
- ❌ Desperdicio de ancho de banda (90%+ peticiones vacías)
- ❌ Carga innecesaria en servidor

WebSocket mantiene una conexión abierta que permite:
- ✅ Push instantáneo desde servidor (latencia <50ms)
- ✅ Sin peticiones innecesarias
- ✅ Eficiencia de recursos

**Analogía:** 
- HTTP polling: Llamar cada 5 minutos preguntando "¿hay noticias?"
- WebSocket: Mantener línea telefónica abierta para notificarte inmediatamente

---

### P3: ¿Qué es Socket.IO y por qué lo usamos sobre WebSocket puro?

**Respuesta:**
Socket.IO es una librería que envuelve WebSocket y agrega características importantes:

**Ventajas de Socket.IO:**
1. **Reconexión automática**: Si se pierde conexión, reconecta automáticamente
2. **Fallback a polling**: Si WebSocket no está disponible, usa long-polling
3. **Rooms nativas**: Sistema de salas/canales integrado
4. **Eventos nombrados**: Más legible que mensajes binarios
5. **Acknowledgments**: Confirmaciones de recepción
6. **Broadcasting**: Fácil envío a múltiples clientes

**WebSocket puro:**
```javascript
ws.send(JSON.stringify({ type: 'message', data: 'Hola' }));
```

**Socket.IO:**
```javascript
socket.emit('sendMessage', { message: 'Hola' });
```

Más simple y con más características out-of-the-box.

---

## CATEGORÍA 2: IMPLEMENTACIÓN EN NESTJS

### P4: ¿Qué es un Gateway en NestJS?

**Respuesta:**
Un Gateway es el equivalente de un Controller pero para WebSockets. Es la clase que:
- Acepta conexiones WebSocket
- Escucha eventos del cliente
- Emite eventos hacia clientes
- Gestiona el ciclo de vida de conexiones

**Comparación:**
```typescript
// HTTP Controller
@Controller('messages')
export class MessagesController {
  @Post()
  createMessage(@Body() data) { }
}

// WebSocket Gateway
@WebSocketGateway()
export class ChatGateway {
  @SubscribeMessage('sendMessage')
  handleMessage(@MessageBody() data) { }
}
```

---

### P5: ¿Qué módulos de NestJS se necesitan para WebSockets?

**Respuesta:**
Se necesitan 3 paquetes principales:

```json
{
  "@nestjs/websockets": "^10.0.0",        // Core de WebSocket
  "@nestjs/platform-socket.io": "^10.0.0", // Adaptador Socket.IO
  "socket.io": "^4.6.0"                    // Librería Socket.IO
}
```

**¿Por qué estos?**
- `@nestjs/websockets`: Proporciona decoradores y abstracciones
- `@nestjs/platform-socket.io`: Adaptador para usar Socket.IO
- `socket.io`: La implementación real de Socket.IO

NestJS también soporta WS (WebSocket puro) como alternativa más ligera.

---

### P6: Explica el ciclo de vida de una conexión WebSocket en tu proyecto

**Respuesta:**

**1. Handshake HTTP → WebSocket:**
```
Cliente: GET /socket.io/?token=abc123
Servidor: 101 Switching Protocols
```

**2. Autenticación (handleConnection):**
- Cliente envía token JWT en `handshake.auth.token`
- Servidor valida con `authService.validateToken()`
- Si válido: acepta y registra cliente
- Si inválido: `client.disconnect()`

**3. Conexión establecida:**
- Evento `connect` en cliente
- `OnGatewayConnection` en servidor
- Cliente guardado en `Map<socketId, ConnectedClient>`
- Servidor envía evento `welcome`

**4. Comunicación bidireccional:**
- Cliente emite eventos con `socket.emit()`
- Servidor escucha con `@SubscribeMessage()`
- Servidor emite con `server.emit()` o `client.emit()`

**5. Desconexión (handleDisconnect):**
- Cliente cierra conexión
- `OnGatewayDisconnect` en servidor
- Limpieza de recursos (eliminar de Map)
- Notificación a otros usuarios

---

### P7: ¿Cómo funcionan los decoradores @SubscribeMessage y @MessageBody?

**Respuesta:**

**@SubscribeMessage('eventName'):**
- Define qué evento del cliente escuchar
- Similar a `@Post`, `@Get` en HTTP pero para WebSocket
- Puede tener múltiples handlers para diferentes eventos

**@MessageBody():**
- Extrae el payload del evento
- Similar a `@Body()` en HTTP REST
- Puede aplicarse validación con DTOs

**Ejemplo:**
```typescript
@SubscribeMessage('sendMessage')  // Escucha evento 'sendMessage'
handleMessage(
  @MessageBody() data: SendMessageDto,  // Extrae y valida payload
  @ConnectedSocket() client: Socket     // Socket del emisor
) {
  console.log('Mensaje recibido:', data);
}
```

**Cliente emite:**
```javascript
socket.emit('sendMessage', { message: 'Hola' });
```

---

## CATEGORÍA 3: SEGURIDAD

### P8: ¿Cómo se implementa la autenticación en WebSocket?

**Respuesta:**
La autenticación tiene 2 fases:

**FASE 1: Obtener token JWT (HTTP REST):**
```typescript
POST /auth/login
{ username, password }
→ { access_token: "jwt_token" }
```

**FASE 2: Usar token en WebSocket:**
```javascript
// Cliente envía token en handshake
const socket = io('http://localhost:3000', {
  auth: { token: access_token }
});
```

**FASE 3: Validación en servidor:**
```typescript
async handleConnection(client: Socket) {
  const token = client.handshake.auth?.token;
  const user = await this.authService.validateToken(token);
  
  if (!user) {
    client.disconnect();  // Rechazar conexión
    return;
  }
  
  // Registrar cliente autenticado
}
```

**IMPORTANTE:** El token se envía UNA VEZ en el handshake, no en cada evento.

---

### P9: ¿Qué es un Guard en WebSocket y cómo se usa?

**Respuesta:**
Un Guard es un "guardia de seguridad" que protege eventos específicos, verificando que el cliente esté autenticado antes de ejecutar la lógica.

**WsAuthGuard:**
```typescript
@Injectable()
export class WsAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client = context.switchToWs().getClient();
    const token = client.handshake.auth?.token;
    
    const user = await this.authService.validateToken(token);
    if (!user) throw new WsException('No autorizado');
    
    client.data.user = user;  // Guardar usuario validado
    return true;
  }
}
```

**Uso:**
```typescript
@UseGuards(WsAuthGuard)  // ← Protege este evento
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data) {
  // Solo se ejecuta si pasa el Guard
}
```

**Diferencia con HTTP Guard:**
- HTTP: `throw new UnauthorizedException()`
- WebSocket: `throw new WsException()`
- HTTP: `context.switchToHttp()`
- WebSocket: `context.switchToWs()`

---

### P10: ¿Qué medidas de seguridad implementaste?

**Respuesta:**
Implementé múltiples capas de seguridad:

**1. Autenticación JWT:**
- Token en handshake
- Validación en `handleConnection`
- Re-validación con Guards

**2. Validación de datos:**
- DTOs con `class-validator`
- `@UsePipes(ValidationPipe)`
- Verificación de tipos y estructura

**3. Guards de autorización:**
- `@UseGuards(WsAuthGuard)`
- Protege eventos sensibles

**4. Sanitización:**
- Escapar HTML para prevenir XSS
- Limitar longitud de mensajes

**5. CORS configurado:**
- Solo orígenes permitidos
- `credentials: true` para auth

**6. Rate limiting (conceptual):**
- Limitar mensajes por minuto
- Prevenir spam

**7. Desconexión de no autenticados:**
- Validar token inmediatamente
- `client.disconnect()` si inválido

---

## CATEGORÍA 4: ROOMS Y EVENTOS

### P11: ¿Qué son las Rooms y cómo funcionan?

**Respuesta:**
Las Rooms (salas) son grupos lógicos de sockets que permiten segmentar comunicación.

**Características:**
- Un socket puede estar en **múltiples rooms** simultáneamente
- Mensajes a una room solo llegan a sus **miembros**
- Útil para: canales de chat, grupos, partidas de juego

**Funcionamiento:**
```typescript
// Unirse a sala
await client.join('general');

// Enviar a sala específica
this.server.to('general').emit('message', data);

// Enviar a sala excepto emisor
client.to('general').emit('message', data);

// Salir de sala
await client.leave('general');
```

**Ejemplo de uso:**
- Usuario 1 en: ['general', 'proyecto']
- Usuario 2 en: ['general', 'ayuda']
- Mensaje a 'proyecto': Solo Usuario 1 lo recibe
- Mensaje a 'general': Ambos lo reciben

---

### P12: ¿Cuál es la diferencia entre server.emit() y client.emit()?

**Respuesta:**

**client.emit(event, data):**
- Envía evento **solo al cliente específico**
- Uso: respuestas personales, confirmaciones

```typescript
client.emit('welcome', { message: 'Hola Alice' });
// Solo Alice recibe esto
```

**server.emit(event, data):**
- Envía evento a **TODOS los clientes conectados** (broadcast global)
- Uso: notificaciones globales, mensajes públicos

```typescript
this.server.emit('newMessage', message);
// TODOS los clientes reciben esto
```

**client.broadcast.emit(event, data):**
- Envía a **todos EXCEPTO el emisor**
- Uso: notificar a otros sin duplicar para el emisor

```typescript
client.broadcast.emit('userConnected', { username: 'Alice' });
// Todos MENOS Alice reciben esto
```

**server.to(room).emit(event, data):**
- Envía solo a **miembros de una sala**
- Uso: mensajes de canal, grupos

```typescript
this.server.to('general').emit('message', data);
// Solo usuarios en 'general' reciben esto
```

---

### P13: Explica el flujo de un mensaje desde que el usuario lo envía hasta que otros lo ven

**Respuesta:**

**1. Usuario escribe y presiona Enter:**
```javascript
// Cliente JavaScript
function sendMessage() {
  const text = input.value;
  socket.emit('sendMessage', { message: text, room: 'general' });
}
```

**2. Evento llega al servidor:**
```typescript
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data, @ConnectedSocket() client) {
  // Gateway recibe el evento
}
```

**3. Validaciones (Guards + DTOs):**
- `@UseGuards(WsAuthGuard)`: Verifica autenticación
- `@UsePipes(ValidationPipe)`: Valida estructura de datos

**4. Procesamiento:**
```typescript
// Obtener usuario emisor
const user = this.connectedClients.get(client.id);

// Crear objeto Message
const message: Message = {
  id: Date.now().toString(),
  content: data.message,
  username: user.username,
  room: data.room,
  timestamp: new Date()
};

// Guardar mensaje
this.messages.push(message);
```

**5. Broadcast a destinatarios:**
```typescript
// Enviar a sala específica
this.server.to(data.room).emit('newMessage', message);
```

**6. Clientes reciben y muestran:**
```javascript
// Todos los clientes en la sala
socket.on('newMessage', (message) => {
  displayMessage(message);  // Mostrar en UI
});
```

**Tiempo total:** <50ms desde envío hasta recepción

---

## CATEGORÍA 5: CASOS DE USO

### P14: ¿Qué casos de uso reales identificaste para WebSockets?

**Respuesta:**
Identifiqué 6 casos principales donde WebSockets son esenciales:

**1. Chat en tiempo real:**
- Apps: WhatsApp, Slack, Discord, Telegram
- Características: Mensajes instantáneos, indicador "escribiendo...", presencia

**2. Notificaciones en tiempo real:**
- Apps: Dashboards administrativos, e-commerce, redes sociales
- Características: Alertas push, badges actualizados, notificaciones de sistema

**3. Tracking de órdenes:**
- Apps: Uber Eats, Rappi, Amazon Delivery
- Características: Ubicación en vivo, estados de pedido, ETAs dinámicos

**4. Dashboards en vivo:**
- Apps: Analytics, monitoreo de servidores, trading
- Características: Gráficos actualizados automáticamente, métricas en tiempo real

**5. Colaboración en documentos:**
- Apps: Google Docs, Notion, Figma, Miro
- Características: Edición simultánea, cursores de usuarios, sincronización

**6. Gaming multijugador:**
- Apps: Juegos online, ajedrez online, Agar.io
- Características: Sincronización de estado, movimientos en tiempo real

---

### P15: ¿Por qué elegiste un sistema de chat para tu proyecto?

**Respuesta:**
Elegí un sistema de chat porque:

**1. Cubre todos los requerimientos:**
- ✅ Demuestra concepto de WebSocket vs HTTP
- ✅ Implementa Gateway en NestJS
- ✅ Muestra ciclo de conexión y eventos
- ✅ Ejemplifica comunicación cliente-servidor
- ✅ Usa Rooms para canales
- ✅ Casos de uso claros
- ✅ Implementa seguridad

**2. Es intuitivo y demostrativo:**
- Todos entienden cómo funciona un chat
- Resultados visibles inmediatamente
- Fácil de demostrar en vivo

**3. Escalable y extensible:**
- Base para agregar: archivos, videollamadas, bots
- Arquitectura similar a apps reales (Slack, Discord)

**4. Didáctico:**
- Código bien comentado
- Patrones claros
- Buenas prácticas aplicadas

---

## CATEGORÍA 6: ARQUITECTURA Y CÓDIGO

### P16: Explica la estructura de módulos de tu proyecto

**Respuesta:**
Usé arquitectura modular de NestJS con 2 módulos principales:

**AuthModule (Autenticación):**
```
auth/
├── auth.controller.ts   # REST endpoints (login, register)
├── auth.service.ts      # Lógica de autenticación y JWT
├── jwt.strategy.ts      # Estrategia Passport para JWT
├── auth.module.ts       # Configuración del módulo
└── dto/                 # DTOs de autenticación
    └── auth.dto.ts
```

**ChatModule (WebSocket):**
```
chat/
├── chat.gateway.ts      # Gateway principal (WebSocket)
├── chat.module.ts       # Configuración del módulo
├── guards/              # Guards de seguridad
│   └── ws-auth.guard.ts
├── dto/                 # DTOs de eventos
│   └── chat.dto.ts
└── interfaces/          # Interfaces TypeScript
    └── chat.interface.ts
```

**Separación de responsabilidades:**
- AuthModule: Maneja login/registro y generación de tokens
- ChatModule: Maneja WebSocket y mensajería
- ChatModule **importa** AuthModule para validar tokens

---

### P17: ¿Por qué usaste Map para almacenar clientes conectados?

**Respuesta:**
Usé `Map<socketId, ConnectedClient>` por eficiencia:

**Ventajas de Map:**
- ✅ **O(1)** para inserción, búsqueda y eliminación
- ✅ Claves pueden ser cualquier tipo (strings, objetos)
- ✅ Mantiene orden de inserción
- ✅ Tiene método `.size` built-in
- ✅ Iterable con `for...of`

**Alternativa Array:**
```typescript
// ❌ Array: O(n) para búsqueda
const user = clients.find(c => c.id === socketId);  // Lento

// ✅ Map: O(1) para búsqueda
const user = clients.get(socketId);  // Rápido
```

**En producción:**
Para múltiples instancias del servidor, esto estaría en **Redis**:
```typescript
// Redis permite compartir estado entre instancias
await redisClient.set(`client:${socketId}`, JSON.stringify(user));
```

---

### P18: ¿Cómo manejas la desconexión inesperada de un cliente?

**Respuesta:**
Socket.IO maneja desconexiones automáticamente:

**1. Detección automática:**
- Socket.IO hace **ping/pong** cada 25 segundos
- Si no hay respuesta en 60 segundos, considera desconectado
- Evento `disconnect` se dispara automáticamente

**2. Limpieza en handleDisconnect:**
```typescript
handleDisconnect(client: Socket) {
  const user = this.connectedClients.get(client.id);
  
  if (user) {
    // Notificar a otros usuarios
    this.server.emit('userDisconnected', {
      username: user.username
    });
    
    // Eliminar del Map (prevenir memory leak)
    this.connectedClients.delete(client.id);
    
    // Socket.IO automáticamente lo saca de todas las rooms
  }
}
```

**3. Reconexión automática (cliente):**
```javascript
// Socket.IO reintenta conectar automáticamente
socket.on('disconnect', () => {
  console.log('Desconectado, reintentando...');
  // Reconexión automática en 1-5 segundos
});

socket.on('connect', () => {
  console.log('Reconectado exitosamente');
});
```

---

## CATEGORÍA 7: ESCALABILIDAD Y PRODUCCIÓN

### P19: ¿Cómo escalarías este proyecto para soportar miles de usuarios?

**Respuesta:**
Para escalar a producción con miles de usuarios:

**1. Redis Adapter (Múltiples instancias):**
```typescript
// Permite sincronizar eventos entre múltiples servidores
import { IoAdapter } from '@nestjs/platform-socket.io';
import * as redisIoAdapter from 'socket.io-redis';

const redisAdapter = redisIoAdapter({ 
  host: 'redis.example.com', 
  port: 6379 
});

app.useWebSocketAdapter(new IoAdapter(redisAdapter));
```

**2. Load Balancer con Sticky Sessions:**
```nginx
# Nginx config
upstream websocket {
  ip_hash;  # Sticky sessions: mismo usuario → mismo servidor
  server backend1:3000;
  server backend2:3000;
  server backend3:3000;
}
```

**3. Base de datos para mensajes:**
```typescript
// MongoDB o PostgreSQL en lugar de array en memoria
@Injectable()
export class MessagesService {
  constructor(
    @InjectModel('Message') private messageModel: Model<Message>
  ) {}
  
  async save(message: Message) {
    return await this.messageModel.create(message);
  }
}
```

**4. Redis para clientes conectados:**
```typescript
// Compartir estado entre instancias
await redisClient.setex(`user:${userId}:sockets`, 3600, socketId);
```

**5. Rate Limiting con @nestjs/throttler:**
```typescript
@Throttle(20, 60)  // 20 mensajes por minuto
@SubscribeMessage('sendMessage')
handleMessage() { }
```

**6. Monitoreo y métricas:**
- Prometheus para métricas
- Grafana para dashboards
- Alertas de desconexiones masivas

---

### P20: ¿Qué limitaciones tiene tu implementación actual?

**Respuesta:**
Mi implementación actual tiene limitaciones conocidas:

**1. Almacenamiento en memoria:**
- ❌ Mensajes y clientes en arrays/Maps
- ✅ **Mejora:** Usar MongoDB/PostgreSQL + Redis

**2. Instancia única:**
- ❌ No soporta múltiples instancias del servidor
- ✅ **Mejora:** Redis Adapter + Load Balancer

**3. Sin persistencia:**
- ❌ Mensajes se pierden al reiniciar servidor
- ✅ **Mejora:** Base de datos para historial

**4. Rate limiting básico:**
- ❌ Implementación simple en memoria
- ✅ **Mejora:** `@nestjs/throttler` con Redis

**5. Sin encriptación end-to-end:**
- ❌ Mensajes en texto plano en servidor
- ✅ **Mejora:** Implementar E2EE (como Signal)

**6. Sin manejo de archivos:**
- ❌ Solo texto
- ✅ **Mejora:** Upload a S3 + compartir URLs

**Estas limitaciones son aceptables para un proyecto universitario demostrativo, pero serían críticas en producción.**

---

## CATEGORÍA 8: COMPARACIONES Y ALTERNATIVAS

### P21: ¿Cuáles son las alternativas a WebSocket?

**Respuesta:**

**1. Server-Sent Events (SSE):**
- **Ventajas:** Simple, reconexión automática, sobre HTTP
- **Desventajas:** Solo servidor→cliente, no bidireccional
- **Uso:** Feeds de noticias, notificaciones

**2. Long Polling:**
- **Ventajas:** Compatible con navegadores antiguos
- **Desventajas:** Alta latencia, ineficiente
- **Uso:** Fallback cuando WebSocket no disponible

**3. HTTP/2 Server Push:**
- **Ventajas:** Sobre HTTP/2, buen caché
- **Desventajas:** No verdadero bidireccional
- **Uso:** Precargar recursos

**4. WebRTC:**
- **Ventajas:** Peer-to-peer, media streaming
- **Desventajas:** Complejo, requiere servidor STUN/TURN
- **Uso:** Videollamadas, transferencia de archivos P2P

**Tabla comparativa:**
```
┌──────────┬────────────┬────────────┬─────────────┬────────┐
│ Método   │Bidireccional│ Latencia   │ Complejidad │ Uso    │
├──────────┼────────────┼────────────┼─────────────┼────────┤
│WebSocket │ Sí         │ Muy baja   │ Media       │ Chat   │
│SSE       │ No         │ Baja       │ Baja        │ Feeds  │
│Polling   │ Simulado   │ Alta       │ Baja        │Legacy  │
│HTTP/2    │ Limitado   │ Media      │ Media       │ Web    │
│WebRTC    │ Sí (P2P)   │ Muy baja   │ Alta        │ Video  │
└──────────┴────────────┴────────────┴─────────────┴────────┘
```

---

### P22: ¿Por qué no usaste GraphQL Subscriptions?

**Respuesta:**
GraphQL Subscriptions también usa WebSocket internamente, pero decidí usar Socket.IO directamente porque:

**Ventajas de Socket.IO sobre GraphQL Subscriptions:**
- ✅ **Más simple** para casos de uso simples
- ✅ **Menor overhead** (no necesita parsing de queries)
- ✅ **Rooms nativas** más intuitivas
- ✅ **Reconexión automática** sin configuración extra
- ✅ **Más control** sobre eventos y broadcasting

**Cuándo usar GraphQL Subscriptions:**
- Cuando ya tienes GraphQL API
- Necesitas tipado fuerte en cliente
- Queries complejas en tiempo real
- Uniformidad con resto de API

Para este proyecto educativo, Socket.IO es más directo para demostrar conceptos de WebSocket.

---

## CATEGORÍA 9: TESTING Y DEBUGGING

### P23: ¿Cómo probarías la funcionalidad WebSocket?

**Respuesta:**
Hay varias formas de testear WebSocket:

**1. Cliente HTML (lo que usé):**
- Abrir múltiples ventanas/pestañas
- Verificar comunicación en tiempo real
- Simple y visual

**2. Postman:**
```
1. Crear WebSocket Request
2. URL: ws://localhost:3000/socket.io/?EIO=4&transport=websocket
3. Enviar handshake: 40{"auth":{"token":"jwt_here"}}
4. Enviar evento: 42["sendMessage",{"message":"Test"}]
```

**3. Tests unitarios (NestJS):**
```typescript
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { Socket, io } from 'socket.io-client';

describe('ChatGateway', () => {
  let app: INestApplication;
  let socket: Socket;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.listen(3001);

    socket = io('http://localhost:3001', {
      auth: { token: 'valid_token' }
    });
  });

  it('should emit welcome on connect', (done) => {
    socket.on('welcome', (data) => {
      expect(data.message).toContain('Bienvenido');
      done();
    });
  });

  it('should receive message when sent', (done) => {
    socket.emit('sendMessage', { message: 'Test' });
    
    socket.on('newMessage', (message) => {
      expect(message.content).toBe('Test');
      done();
    });
  });

  afterAll(async () => {
    socket.disconnect();
    await app.close();
  });
});
```

**4. Herramientas especializadas:**
- **Socket.IO Client Tool** (extensión de Chrome)
- **websocat** (CLI tool)
- **Artillery** (load testing)

---

### P24: ¿Cómo debuggeas problemas de WebSocket?

**Respuesta:**

**1. Logs del servidor:**
```typescript
@WebSocketGateway()
export class ChatGateway {
  private logger = new Logger('ChatGateway');

  handleConnection(client: Socket) {
    this.logger.log(`🔗 Cliente conectando: ${client.id}`);
    this.logger.debug(`Token: ${client.handshake.auth?.token}`);
  }

  @SubscribeMessage('sendMessage')
  handleMessage(@MessageBody() data) {
    this.logger.log(`💬 Mensaje recibido: ${JSON.stringify(data)}`);
  }
}
```

**2. DevTools del navegador:**
```javascript
// En cliente, habilitar debug
localStorage.debug = 'socket.io-client:*';

// Luego ver logs en consola
socket.on('connect', () => {
  console.log('Conectado:', socket.id);
  console.log('Auth:', socket.auth);
});
```

**3. Network tab (Chrome DevTools):**
- Filter: WS (WebSocket)
- Ver frames enviados/recibidos
- Inspeccionar handshake

**4. Eventos de error:**
```javascript
socket.on('connect_error', (error) => {
  console.error('Error de conexión:', error.message);
});

socket.on('error', (error) => {
  console.error('Error:', error);
});
```

**5. Herramientas externas:**
- **Socket.IO Admin UI**: Dashboard web para ver conexiones
- **Wireshark**: Para inspeccionar paquetes de red

---

## PREGUNTAS BONUS

### P25: Si tuvieras que implementar esto de nuevo, ¿qué cambiarías?

**Respuesta:**

**Mejoraría:**

**1. Persistencia desde el inicio:**
- MongoDB para mensajes
- Redis para sesiones
- Desde el día 1, no como agregado posterior

**2. TypeORM/Prisma:**
- Entidades bien definidas
- Migraciones automáticas
- Relaciones entre usuarios y mensajes

**3. Testing más robusto:**
- Tests E2E con Socket.IO client
- Coverage >80%
- CI/CD con GitHub Actions

**4. Docker Compose:**
```yaml
services:
  app:
    build: .
    ports: ["3000:3000"]
  redis:
    image: redis:alpine
  mongodb:
    image: mongo:latest
```

**5. Documentación con Swagger:**
- API REST documentada
- Eventos WebSocket documentados
- Ejemplos de payloads

**6. Monitoreo:**
- Sentry para errores
- Prometheus + Grafana para métricas
- Logs estructurados (Winston)

---

### P26: ¿Qué aprendiste desarrollando este proyecto?

**Respuesta:**

**Técnicamente:**
- Diferencia profunda entre HTTP y WebSocket
- Arquitectura de NestJS (módulos, decoradores, inyección)
- Seguridad en aplicaciones real-time (JWT, Guards, validación)
- Socket.IO y sus características (rooms, broadcasting)
- TypeScript avanzado (interfaces, genéricos, decoradores)

**Conceptualmente:**
- Cuándo usar WebSocket vs HTTP
- Trade-offs de arquitectura (memoria vs DB, monolito vs microservicios)
- Importancia de múltiples capas de seguridad
- Escalabilidad y sus desafíos

**Soft skills:**
- Documentar código para otros (y para mí en el futuro)
- Explicar conceptos técnicos claramente
- Estructurar proyecto para fácil comprensión

**Lo más importante:**
Entendí que WebSocket no es un reemplazo de HTTP, sino una herramienta complementaria para casos de uso específicos que requieren comunicación en tiempo real.

---

**TIPS FINALES PARA LA SUSTENTACIÓN:**

1. **Sé honesto:** Si no sabes algo, di "No lo implementé pero la solución sería..."
2. **Da ejemplos:** Siempre relaciona con apps reales (WhatsApp, Slack)
3. **Muestra el código:** Abre el proyecto y señala partes clave
4. **Demuestra en vivo:** Nada convence más que verlo funcionar
5. **Menciona limitaciones:** Demuestra pensamiento crítico
6. **Habla de mejoras:** Muestra que entiendes el siguiente nivel

¡Mucha suerte en tu sustentación! 🚀
