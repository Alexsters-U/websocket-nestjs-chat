# Sistema de Chat en Tiempo Real con WebSockets - NestJS

## 📚 Documentación Completa para Sustentación

---

## 1. CONCEPTO GENERAL DE WEBSOCKETS

### ¿Qué son los WebSockets?

**WebSocket** es un protocolo de comunicación bidireccional y full-duplex sobre una única conexión TCP. Proporciona un canal de comunicación persistente entre cliente y servidor.

### Diferencias con HTTP Tradicional

| Aspecto | HTTP (Request-Response) | WebSocket |
|---------|-------------------------|-----------|
| **Modelo de comunicación** | Unidireccional (cliente → servidor) | Bidireccional (cliente ↔ servidor) |
| **Conexión** | Nueva conexión por cada petición | Conexión persistente |
| **Latencia** | Alta (handshake en cada petición) | Baja (handshake inicial único) |
| **Overhead** | Headers completos en cada petición | Frame headers mínimos |
| **Push del servidor** | No nativo (requiere polling/SSE) | Nativo (push instantáneo) |
| **Casos de uso** | APIs REST, CRUD, páginas web | Chat, notificaciones real-time, gaming |

### Ventajas de WebSockets

✅ **Comunicación en tiempo real**: El servidor puede enviar datos al cliente sin que este lo solicite
✅ **Reducción de latencia**: Sin overhead de conexiones repetidas
✅ **Eficiencia de ancho de banda**: Headers pequeños después del handshake
✅ **Bidireccionalidad**: Ambos pueden iniciar comunicación
✅ **Estado persistente**: La conexión se mantiene abierta

### Desventajas de WebSockets

❌ **Complejidad**: Más complejo que HTTP simple
❌ **Escalabilidad**: Conexiones persistentes consumen recursos del servidor
❌ **Compatibilidad**: Requiere soporte en navegadores antiguos (fallback necesario)
❌ **Debugging**: Más difícil de depurar que HTTP REST

---

## 2. IMPLEMENTACIÓN EN NESTJS

### ¿Qué módulos proporciona NestJS para WebSockets?

NestJS proporciona el módulo `@nestjs/websockets` que ofrece:

1. **Decoradores**:
   - `@WebSocketGateway()`: Define un Gateway (punto de entrada WebSocket)
   - `@SubscribeMessage()`: Escucha eventos específicos
   - `@MessageBody()`: Extrae el payload del evento
   - `@ConnectedSocket()`: Accede al socket del cliente

2. **Interfaces del ciclo de vida**:
   - `OnGatewayInit`: Ejecutado cuando el Gateway se inicializa
   - `OnGatewayConnection`: Ejecutado cuando un cliente se conecta
   - `OnGatewayDisconnect`: Ejecutado cuando un cliente se desconecta

3. **Librerías subyacentes soportadas**:
   - **Socket.IO** (por defecto): Más características, fallback automático
   - **WS**: WebSocket puro, más ligero

### ¿Qué es un Gateway?

Un **Gateway** es el equivalente de un **Controller** pero para WebSockets.

```typescript
@WebSocketGateway({ cors: { origin: '*' } })
export class ChatGateway {
  @WebSocketServer()
  server: Server; // Instancia del servidor Socket.IO

  @SubscribeMessage('sendMessage')
  handleMessage(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
    // Lógica del evento
    this.server.emit('newMessage', data); // Broadcast a todos
  }
}
```

### ¿Cuál es su propósito en la arquitectura?

El Gateway actúa como:
- **Punto de entrada** para conexiones WebSocket
- **Manejador de eventos** del cliente
- **Emisor de eventos** hacia el cliente
- **Gestor del ciclo de vida** de las conexiones

**Arquitectura del proyecto:**

```
┌─────────────┐          ┌──────────────┐          ┌─────────────┐
│   Cliente   │ ◄──WS──► │   Gateway    │ ◄──────► │  Services   │
│  (Browser)  │          │ (WebSocket)  │          │  (Lógica)   │
└─────────────┘          └──────────────┘          └─────────────┘
                                │
                                │ Usa
                                ▼
                         ┌──────────────┐
                         │  AuthService │
                         │ (Validación) │
                         └──────────────┘
```

---

## 3. CICLO DE CONEXIÓN Y EVENTOS

### Flujo completo de una conexión WebSocket

```
1. HANDSHAKE (HTTP → WebSocket)
   Cliente envía: GET /socket.io/?token=abc123
   Servidor responde: 101 Switching Protocols
   
2. AUTENTICACIÓN
   - Cliente envía token JWT en handshake
   - Servidor valida token
   - Si válido: acepta conexión
   - Si inválido: cierra conexión
   
3. CONEXIÓN ESTABLECIDA
   - Evento 'connect' en cliente
   - OnGatewayConnection en servidor
   - Cliente registrado en Map<socketId, ConnectedClient>
   
4. COMUNICACIÓN BIDIRECCIONAL
   Cliente → Servidor: emit('sendMessage', { message: 'Hola' })
   Servidor → Cliente: emit('newMessage', { ... })
   Servidor → Todos: server.emit('broadcast', { ... })
   Servidor → Sala: server.to('room1').emit('roomMessage', { ... })
   
5. DESCONEXIÓN
   - Cliente cierra conexión (navegador cerrado, timeout, etc.)
   - OnGatewayDisconnect en servidor
   - Limpieza de recursos
   - Notificación a otros usuarios
```

### Eventos principales del proyecto

| Evento | Dirección | Descripción |
|--------|-----------|-------------|
| `connect` | Sistema | Cliente conectado exitosamente |
| `disconnect` | Sistema | Cliente desconectado |
| `welcome` | S → C | Mensaje de bienvenida al cliente |
| `sendMessage` | C → S | Cliente envía mensaje |
| `newMessage` | S → C | Nuevo mensaje para mostrar |
| `joinRoom` | C → S | Cliente se une a sala |
| `leaveRoom` | C → S | Cliente abandona sala |
| `userConnected` | S → C | Notificación de nuevo usuario |
| `userDisconnected` | S → C | Notificación de usuario salido |
| `typing` | C → S | Usuario está escribiendo |
| `userTyping` | S → C | Mostrar indicador de escritura |
| `connectedUsers` | S → C | Lista de usuarios conectados |
| `getMessages` | C → S | Solicitar historial |

### Decoradores para escuchar y emitir eventos

**Escuchar eventos del cliente:**
```typescript
@SubscribeMessage('sendMessage')
handleMessage(
  @MessageBody() data: SendMessageDto,
  @ConnectedSocket() client: Socket
) {
  // data contiene el payload enviado por el cliente
  // client es el socket del emisor
}
```

**Emitir eventos al cliente:**
```typescript
// A un cliente específico
client.emit('evento', { data: 'valor' });

// A todos los clientes
this.server.emit('evento', { data: 'valor' });

// A todos excepto al emisor
client.broadcast.emit('evento', { data: 'valor' });

// A una sala específica
this.server.to('roomName').emit('evento', { data: 'valor' });

// A una sala excepto al emisor
client.to('roomName').emit('evento', { data: 'valor' });
```

---

## 4. COMUNICACIÓN CLIENTE-SERVIDOR

### Conexión desde diferentes clientes

#### **JavaScript/TypeScript (Browser)**
```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: { token: 'jwt_token_here' }
});

socket.on('connect', () => {
  console.log('Conectado');
});

socket.emit('sendMessage', { message: 'Hola' });
```

#### **Angular**
```typescript
import { Socket } from 'ngx-socket-io';

export class ChatComponent {
  constructor(private socket: Socket) {
    this.socket.on('newMessage', (msg) => {
      console.log(msg);
    });
  }

  sendMessage(text: string) {
    this.socket.emit('sendMessage', { message: text });
  }
}
```

#### **React**
```jsx
import { useEffect, useState } from 'react';
import io from 'socket.io-client';

function Chat() {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const newSocket = io('http://localhost:3000', {
      auth: { token: localStorage.getItem('token') }
    });
    setSocket(newSocket);

    newSocket.on('newMessage', (msg) => {
      console.log(msg);
    });

    return () => newSocket.close();
  }, []);

  const sendMessage = (text) => {
    socket.emit('sendMessage', { message: text });
  };

  return <div>...</div>;
}
```

#### **Vue.js**
```vue
<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import io from 'socket.io-client';

const socket = ref(null);

onMounted(() => {
  socket.value = io('http://localhost:3000', {
    auth: { token: localStorage.getItem('token') }
  });
  
  socket.value.on('newMessage', (msg) => {
    console.log(msg);
  });
});

onUnmounted(() => {
  socket.value?.disconnect();
});

const sendMessage = (text) => {
  socket.value.emit('sendMessage', { message: text });
};
</script>
```

#### **Postman (Testing)**
1. Crear nueva conexión WebSocket
2. URL: `ws://localhost:3000/socket.io/?token=jwt_token`
3. Conectar
4. Enviar evento JSON:
```json
{
  "event": "sendMessage",
  "data": { "message": "Test desde Postman" }
}
```

---

## 5. SALAS, CANALES Y ROOMS

### ¿Qué son las Rooms?

Las **Rooms** (salas) son grupos lógicos de sockets que permiten segmentar la comunicación.

**Características:**
- Un socket puede estar en múltiples rooms simultáneamente
- Los mensajes enviados a una room solo los reciben sus miembros
- Ideal para canales de chat, partidas de juego, departamentos, etc.

### Implementación de Rooms

**Unirse a una sala:**
```typescript
@SubscribeMessage('joinRoom')
async handleJoinRoom(
  @MessageBody() data: { room: string },
  @ConnectedSocket() client: Socket
) {
  await client.join(data.room);
  this.server.to(data.room).emit('userJoined', {
    username: client.data.user.username
  });
}
```

**Salir de una sala:**
```typescript
@SubscribeMessage('leaveRoom')
async handleLeaveRoom(
  @MessageBody() data: { room: string },
  @ConnectedSocket() client: Socket
) {
  await client.leave(data.room);
}
```

**Enviar mensaje a una sala:**
```typescript
this.server.to('sala-general').emit('newMessage', {
  content: 'Mensaje solo para sala-general'
});
```

### Casos de uso prácticos

| Caso de Uso | Implementación con Rooms |
|-------------|-------------------------|
| **Chat de equipos** | Cada equipo es una room (#marketing, #ventas) |
| **Notificaciones por rol** | room-admins, room-users |
| **Juegos multijugador** | Cada partida es una room |
| **Mensajes privados** | Room única: `${userId1}-${userId2}` |
| **Streaming de eventos** | Suscripciones por tema (room-deportes, room-noticias) |

---

## 6. CASOS DE USO PRÁCTICOS

### 1. Chat en Tiempo Real
- **Escenario**: Aplicaciones de mensajería (WhatsApp, Slack, Discord)
- **Características**:
  - Mensajes instantáneos
  - Indicadores de "escribiendo..."
  - Notificaciones de entrada/salida de usuarios
  - Salas/canales
  - Historial de mensajes

### 2. Notificaciones en Tiempo Real
- **Escenario**: Dashboards administrativos, e-commerce
- **Características**:
  - Alertas instantáneas (nueva venta, nuevo pedido)
  - Notificaciones de sistema
  - Badges con contadores actualizados en vivo

### 3. Tracking de Órdenes
- **Escenario**: Delivery (Uber Eats, Rappi), logística
- **Características**:
  - Actualización de estado de pedido en tiempo real
  - Ubicación en vivo del repartidor
  - ETAs dinámicos

### 4. Dashboards en Vivo
- **Escenario**: Monitoreo de sistemas, analytics
- **Características**:
  - Gráficos actualizados automáticamente
  - Métricas en tiempo real (usuarios activos, ventas)
  - Alertas de umbrales

### 5. Colaboración en Documentos
- **Escenario**: Google Docs, Notion, Figma
- **Características**:
  - Edición simultánea
  - Cursores de usuarios en tiempo real
  - Sincronización de cambios instantánea

### 6. Gaming Multijugador
- **Escenario**: Juegos en línea
- **Características**:
  - Sincronización de estado del juego
  - Movimientos de jugadores en tiempo real
  - Matchmaking y lobbies

---

## 7. BUENAS PRÁCTICAS Y SEGURIDAD

### Aspectos de Seguridad

#### 1. **Autenticación**

**❌ INCORRECTO:**
```typescript
// NUNCA confiar en datos del cliente sin validar
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data: any) {
  // ¡Sin verificar quién envía!
  this.server.emit('newMessage', data);
}
```

**✅ CORRECTO:**
```typescript
// Validar token JWT en cada conexión
async handleConnection(client: Socket) {
  const token = client.handshake.auth?.token;
  const user = await this.authService.validateToken(token);
  
  if (!user) {
    client.disconnect();
    return;
  }
  
  client.data.user = user; // Adjuntar usuario validado
}

// Usar Guards para proteger eventos
@UseGuards(WsAuthGuard)
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data: any, @ConnectedSocket() client: Socket) {
  // client.data.user ya está validado por el Guard
}
```

#### 2. **Validación de Datos**

**✅ Usar DTOs con class-validator:**
```typescript
export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  message: string;

  @IsString()
  @IsOptional()
  room?: string;
}

@UsePipes(new ValidationPipe())
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data: SendMessageDto) {
  // data ya está validado automáticamente
}
```

#### 3. **Rate Limiting**

Prevenir spam de mensajes:
```typescript
// Usar librerías como @nestjs/throttler
import { Throttle } from '@nestjs/throttler';

@Throttle(10, 60) // Max 10 mensajes por minuto
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data: SendMessageDto) {
  // ...
}
```

#### 4. **Sanitización de Contenido**

Prevenir XSS en mensajes:
```typescript
import * as DOMPurify from 'isomorphic-dompurify';

const sanitizedMessage = DOMPurify.sanitize(data.message);
```

#### 5. **CORS Configurado Correctamente**

```typescript
@WebSocketGateway({
  cors: {
    origin: process.env.ALLOWED_ORIGINS.split(','), // Solo dominios permitidos
    credentials: true
  }
})
```

#### 6. **Límites de Conexiones**

```typescript
// Limitar conexiones por usuario
private maxConnectionsPerUser = 3;

async handleConnection(client: Socket) {
  const user = await this.validateUser(client);
  const userConnections = this.getUserConnectionCount(user.id);
  
  if (userConnections >= this.maxConnectionsPerUser) {
    client.disconnect();
    return;
  }
}
```

#### 7. **Seguridad del Gateway**

**Configuración de producción:**
```typescript
@WebSocketGateway({
  cors: {
    origin: process.env.ALLOWED_ORIGINS.split(','),
    credentials: true
  },
  transports: ['websocket'], // Solo WebSocket, sin polling en producción
  allowEIO3: false, // Deshabilitar versiones antiguas
  pingTimeout: 60000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e6 // Limitar tamaño de mensajes (1MB)
})
```

### Consideraciones de Producción

#### Escalabilidad
- **Redis Adapter**: Para múltiples instancias del servidor
```typescript
import { IoAdapter } from '@nestjs/platform-socket.io';
import * as redisIoAdapter from 'socket.io-redis';

const redisAdapter = redisIoAdapter({ host: 'localhost', port: 6379 });
app.useWebSocketAdapter(new IoAdapter(redisAdapter));
```

#### Monitoreo
- Registrar eventos importantes
- Alertas de desconexiones masivas
- Métricas de latencia

#### Gestión de Recursos
- Limpiar timeouts y listeners
- Cerrar conexiones inactivas
- Límites de memoria

---

## 8. ESTRUCTURA DEL PROYECTO

```
websocket-chat-nestjs/
├── src/
│   ├── auth/                      # Módulo de autenticación
│   │   ├── dto/
│   │   │   └── auth.dto.ts       # DTOs de login/register
│   │   ├── interfaces/
│   │   │   └── auth.interface.ts # Interfaces de User y JWT
│   │   ├── auth.controller.ts    # Endpoints REST de auth
│   │   ├── auth.service.ts       # Lógica de autenticación
│   │   ├── auth.module.ts        # Módulo de auth
│   │   └── jwt.strategy.ts       # Estrategia Passport JWT
│   │
│   ├── chat/                      # Módulo de WebSocket
│   │   ├── dto/
│   │   │   └── chat.dto.ts       # DTOs de eventos WebSocket
│   │   ├── interfaces/
│   │   │   └── chat.interface.ts # Interfaces de Message y Client
│   │   ├── guards/
│   │   │   └── ws-auth.guard.ts  # Guard de autenticación WS
│   │   ├── chat.gateway.ts       # Gateway principal ⭐
│   │   └── chat.module.ts        # Módulo de chat
│   │
│   ├── app.module.ts              # Módulo raíz
│   └── main.ts                    # Punto de entrada
│
├── client/                        # Cliente frontend
│   └── index.html                 # SPA con Socket.IO client
│
├── .env                           # Variables de entorno
├── package.json                   # Dependencias
├── tsconfig.json                  # Configuración TypeScript
└── README.md                      # Esta documentación
```

---

## 9. GUÍA DE INSTALACIÓN Y EJECUCIÓN

### Requisitos Previos
- Node.js 18+ 
- npm o yarn

### Instalación

```bash
# Instalar dependencias
npm install
```

### Configuración

Editar `.env` con tus valores:
```env
PORT=3000
JWT_SECRET=tu_clave_secreta_aquí
CORS_ORIGIN=http://localhost:4200,http://localhost:3001
```

### Ejecución

```bash
# Desarrollo (con hot-reload)
npm run start:dev

# Producción
npm run build
npm run start:prod
```

### Probar el Cliente

1. Abrir `client/index.html` en un navegador
2. Registrar un usuario
3. Iniciar sesión
4. Abrir otra ventana/pestaña para simular otro usuario
5. Enviar mensajes y ver comunicación en tiempo real

---

## 10. ENDPOINTS Y EVENTOS

### REST API (HTTP)

| Método | Endpoint | Descripción | Body |
|--------|----------|-------------|------|
| POST | `/auth/register` | Registrar usuario | `{ username, password }` |
| POST | `/auth/login` | Iniciar sesión | `{ username, password }` |

### WebSocket Events

#### Cliente → Servidor

| Evento | Parámetros | Descripción |
|--------|-----------|-------------|
| `sendMessage` | `{ message, room? }` | Enviar mensaje |
| `joinRoom` | `{ room }` | Unirse a sala |
| `leaveRoom` | `{ room }` | Salir de sala |
| `typing` | `{ room?, isTyping }` | Indicador de escritura |
| `getMessages` | `{ room?, limit? }` | Obtener historial |
| `getStats` | - | Obtener estadísticas |

#### Servidor → Cliente

| Evento | Datos | Descripción |
|--------|-------|-------------|
| `welcome` | `{ message, userId, username }` | Bienvenida al conectar |
| `newMessage` | `Message` | Nuevo mensaje |
| `userConnected` | `{ userId, username, timestamp }` | Usuario conectado |
| `userDisconnected` | `{ userId, username, timestamp }` | Usuario desconectado |
| `connectedUsers` | `User[]` | Lista de usuarios |
| `userTyping` | `{ userId, username, isTyping }` | Usuario escribiendo |
| `userJoinedRoom` | `{ room, userId, username }` | Usuario se unió a sala |
| `userLeftRoom` | `{ room, userId, username }` | Usuario salió de sala |

---

## 11. CONCEPTOS CLAVE PARA LA SUSTENTACIÓN

### Pregunta 1: "¿Por qué usar WebSockets en lugar de HTTP?"

**Respuesta:**
HTTP es un protocolo stateless de request-response, donde el cliente siempre inicia la comunicación. Para aplicaciones en tiempo real, esto implica polling (consultas repetidas), lo cual es ineficiente.

WebSockets establece una conexión persistente bidireccional, permitiendo que el servidor envíe datos al cliente sin que este lo solicite, reduciendo latencia y overhead.

### Pregunta 2: "¿Cómo se autentica una conexión WebSocket?"

**Respuesta:**
La autenticación se realiza mediante JWT en el handshake inicial:

1. Cliente obtiene token JWT vía REST API (login)
2. Cliente envía token en `socket.handshake.auth.token`
3. Servidor valida token en `handleConnection`
4. Si válido, acepta; si no, desconecta
5. Cada evento sensible usa `@UseGuards(WsAuthGuard)` para re-verificar

### Pregunta 3: "¿Qué son las Rooms y para qué sirven?"

**Respuesta:**
Las Rooms son grupos lógicos de sockets que permiten segmentar comunicación. Sirven para:
- Canales de chat (#general, #ayuda)
- Notificaciones por departamento
- Mensajes privados entre usuarios
- Partidas de juego

Un socket puede estar en múltiples rooms y los mensajes solo llegan a miembros de esa room.

### Pregunta 4: "¿Cómo se diferencia de Server-Sent Events (SSE)?"

**Respuesta:**

| Característica | WebSocket | SSE |
|----------------|-----------|-----|
| Dirección | Bidireccional | Unidireccional (S→C) |
| Protocolo | ws:// / wss:// | HTTP |
| Formato | Binario/Texto | Solo texto (UTF-8) |
| Reconexión | Manual | Automática |
| Uso | Chat, gaming | Notificaciones, feeds |

WebSocket es más flexible, SSE más simple para casos unidireccionales.

---

## 12. DEMO Y TESTING

### Flujo de Demostración

1. **Mostrar arquitectura** (diagrama del README)
2. **Explicar Gateway** (`chat.gateway.ts`)
3. **Mostrar autenticación** (Guard + JWT)
4. **Demostrar en vivo**:
   - Abrir 2 ventanas del cliente
   - Registrar 2 usuarios
   - Enviar mensajes (ver tiempo real)
   - Crear sala y unirse
   - Enviar mensaje en sala (solo miembros lo ven)
   - Indicador "escribiendo..."
5. **Mostrar logs del servidor** (eventos en consola)

### Testing con cURL (REST API)

```bash
# Registrar usuario
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"test123"}'

# Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"test123"}'
```

---

## 📖 REFERENCIAS Y RECURSOS

- [Documentación oficial Socket.IO](https://socket.io/docs/v4/)
- [NestJS WebSockets](https://docs.nestjs.com/websockets/gateways)
- [RFC 6455 - The WebSocket Protocol](https://datatracker.ietf.org/doc/html/rfc6455)
- [JWT.io](https://jwt.io/)

---

**Desarrollado para proyecto universitario - NestJS WebSocket Chat System**
