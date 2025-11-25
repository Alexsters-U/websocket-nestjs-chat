# 📊 DIAGRAMAS VISUALES DEL PROYECTO

## 1. FLUJO COMPLETO DE COMUNICACIÓN

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENTE (Browser)                              │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                         index.html                                │  │
│  │  - Socket.IO Client Library                                       │  │
│  │  - UI (Login, Chat, Salas)                                       │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└──────────────────────┬──────────────────────────────────────────────────┘
                       │
                       │ (1) HTTP POST /auth/login
                       │     { username, password }
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     SERVIDOR NestJS - Puerto 3000                       │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                      AuthController (REST)                        │  │
│  │  POST /auth/register                                              │  │
│  │  POST /auth/login                                                │  │
│  └────────────────┬─────────────────────────────────────────────────┘  │
│                   │                                                     │
│                   ▼                                                     │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                        AuthService                                │  │
│  │  - validateCredentials()                                          │  │
│  │  - generateJWT()                                                  │  │
│  │  - validateToken()                                                │  │
│  └────────────────┬─────────────────────────────────────────────────┘  │
└────────────────────┼─────────────────────────────────────────────────────┘
                     │
                     │ (2) Respuesta: { access_token: "jwt..." }
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENTE (Browser)                              │
│  Guarda token en memoria                                                │
└──────────────────────┬──────────────────────────────────────────────────┘
                       │
                       │ (3) WebSocket Connect
                       │     ws://localhost:3000
                       │     auth: { token: "jwt..." }
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     SERVIDOR NestJS - WebSocket                         │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                      ChatGateway                                  │  │
│  │                                                                   │  │
│  │  handleConnection(client: Socket) {                               │  │
│  │    ├─ Extrae token del handshake                                 │  │
│  │    ├─ Valida token con AuthService                               │  │
│  │    ├─ Si válido: acepta conexión                                │  │
│  │    └─ Si inválido: client.disconnect()                          │  │
│  │  }                                                                │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└────────────────────┬────────────────────────────────────────────────────┘
                     │
                     │ (4) Evento: welcome
                     │     { message: "Bienvenido!", username: "..." }
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENTE (Browser)                              │
│  Muestra pantalla de chat                                               │
└──────────────────────┬──────────────────────────────────────────────────┘
                       │
                       │ (5) Cliente emite evento
                       │     socket.emit('sendMessage', { message: "Hola" })
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      ChatGateway - Servidor                             │
│                                                                         │
│  @SubscribeMessage('sendMessage')                                       │
│  handleMessage(data, client) {                                          │
│    ├─ Valida con WsAuthGuard                                           │
│    ├─ Valida DTO (SendMessageDto)                                      │
│    ├─ Crea objeto Message                                              │
│    ├─ Guarda en array de mensajes                                      │
│    └─ Emite a todos: server.emit('newMessage', message)                │
│  }                                                                      │
└────────────────────┬────────────────────────────────────────────────────┘
                     │
                     │ (6) Broadcast: newMessage
                     │     A TODOS los clientes conectados
                     │
         ┌───────────┴───────────┬──────────────┬──────────────┐
         ▼                       ▼              ▼              ▼
   ┌──────────┐           ┌──────────┐    ┌──────────┐   ┌──────────┐
   │ Cliente 1│           │ Cliente 2│    │ Cliente 3│   │Cliente N │
   │  (Alice) │           │  (Bob)   │    │  (Carol) │   │   ...    │
   └──────────┘           └──────────┘    └──────────┘   └──────────┘
   Recibe mensaje         Recibe mensaje  Recibe mensaje  Recibe...
   Lo muestra en UI       Lo muestra      Lo muestra      Lo muestra
```

---

## 2. ARQUITECTURA DE MÓDULOS

```
┌─────────────────────────────────────────────────────────────────┐
│                         APP MODULE                              │
│                       (Raíz del proyecto)                       │
│                                                                 │
│   imports: [AuthModule, ChatModule]                             │
└────────────┬───────────────────────────────────┬────────────────┘
             │                                   │
     ┌───────▼──────────┐            ┌──────────▼──────────┐
     │   AUTH MODULE    │            │    CHAT MODULE      │
     │                  │            │                     │
     │  Controllers:    │            │  Providers:         │
     │  - AuthController│            │  - ChatGateway      │
     │                  │            │                     │
     │  Providers:      │            │  Imports:           │
     │  - AuthService   │◄───────────┤  - AuthModule       │
     │  - JwtStrategy   │  Usa       │    (para validar)   │
     │                  │            │                     │
     │  Exports:        │            └─────────────────────┘
     │  - AuthService   │
     │  - JwtModule     │
     └──────────────────┘
```

---

## 3. FLUJO DE AUTENTICACIÓN DETALLADO

```
┌────────────┐                                    ┌─────────────┐
│  Cliente   │                                    │  Servidor   │
└──────┬─────┘                                    └──────┬──────┘
       │                                                 │
       │  (1) POST /auth/login                           │
       │      { username: "alice", password: "123" }     │
       ├────────────────────────────────────────────────►│
       │                                                 │
       │                                   (2) AuthService.login()
       │                                        ├─ Busca usuario en DB
       │                                        ├─ bcrypt.compare(pass)
       │                                        ├─ Genera JWT payload
       │                                        └─ jwtService.sign(payload)
       │                                                 │
       │  (3) { access_token: "eyJhbGc..." }            │
       │◄────────────────────────────────────────────────┤
       │                                                 │
       │  Cliente guarda token                           │
       │                                                 │
       │  (4) WebSocket Connect                          │
       │      { auth: { token: "eyJhbGc..." } }          │
       ├────────────────────────────────────────────────►│
       │                                                 │
       │                                   (5) Gateway.handleConnection()
       │                                        ├─ Extrae token
       │                                        ├─ authService.validateToken()
       │                                        │   ├─ jwtService.verify()
       │                                        │   └─ Busca usuario
       │                                        ├─ Si válido: registra cliente
       │                                        └─ Si no: client.disconnect()
       │                                                 │
       │  (6) Evento: welcome                            │
       │◄────────────────────────────────────────────────┤
       │                                                 │
       │  [Conexión autenticada establecida]            │
       │                                                 │
       │  (7) socket.emit('sendMessage', {...})          │
       ├────────────────────────────────────────────────►│
       │                                                 │
       │                                   (8) @SubscribeMessage('sendMessage')
       │                                        ├─ @UseGuards(WsAuthGuard)
       │                                        │   ├─ Re-valida token
       │                                        │   └─ Si OK, continúa
       │                                        ├─ @UsePipes(ValidationPipe)
       │                                        │   └─ Valida DTO
       │                                        └─ Ejecuta lógica
       │                                                 │
       │  (9) server.emit('newMessage', {...})           │
       │◄────────────────────────────────────────────────┤
       │                                                 │
```

---

## 4. ROOMS (SALAS) - FUNCIONAMIENTO

```
┌───────────────────────────────────────────────────────────────────┐
│                       Servidor Socket.IO                          │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │                    Clientes Conectados                       │ │
│  │                                                              │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │ │
│  │  │ Socket 1 │  │ Socket 2 │  │ Socket 3 │  │ Socket 4 │    │ │
│  │  │  Alice   │  │   Bob    │  │  Carol   │  │  Dave    │    │ │
│  │  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘    │ │
│  │       │             │             │             │           │ │
│  └───────┼─────────────┼─────────────┼─────────────┼───────────┘ │
│          │             │             │             │             │
│  ┌───────▼─────────────▼─────────────▼─────────────▼───────────┐ │
│  │                    Rooms (Salas)                             │ │
│  │                                                              │ │
│  │  ┌──────────────────┐  ┌──────────────────┐                 │ │
│  │  │   Room: general  │  │   Room: ayuda    │                 │ │
│  │  │                  │  │                  │                 │ │
│  │  │  - Socket 1 ✓    │  │  - Socket 2 ✓    │                 │ │
│  │  │  - Socket 2 ✓    │  │  - Socket 3 ✓    │                 │ │
│  │  │  - Socket 3 ✓    │  │                  │                 │ │
│  │  │  - Socket 4 ✓    │  │                  │                 │ │
│  │  └──────────────────┘  └──────────────────┘                 │ │
│  │                                                              │ │
│  │  ┌──────────────────┐                                        │ │
│  │  │   Room: proyecto │                                        │ │
│  │  │                  │                                        │ │
│  │  │  - Socket 1 ✓    │                                        │ │
│  │  │  - Socket 4 ✓    │                                        │ │
│  │  └──────────────────┘                                        │ │
│  └──────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────┘

EJEMPLO DE EMISIÓN:

1. server.emit('event', data)
   → Envía a: Socket 1, 2, 3, 4 (TODOS)

2. server.to('general').emit('event', data)
   → Envía a: Socket 1, 2, 3, 4 (todos en 'general')

3. server.to('ayuda').emit('event', data)
   → Envía a: Socket 2, 3 (solo los de 'ayuda')

4. server.to('proyecto').emit('event', data)
   → Envía a: Socket 1, 4 (solo los de 'proyecto')

5. Socket1.to('general').emit('event', data)
   → Envía a: Socket 2, 3, 4 (todos en 'general' EXCEPTO Socket 1)
```

---

## 5. COMPARACIÓN: HTTP POLLING vs WEBSOCKET

```
HTTP POLLING (Ineficiente):
═══════════════════════════

Cliente                                    Servidor
  │                                           │
  ├──HTTP GET /messages ────────────────────►│
  │                                           ├─ Consulta DB
  │                                           ├─ No hay nuevos
  │◄──200 OK: [] ─────────────────────────────┤
  │                                           │
  │  [Espera 2 segundos]                      │
  │                                           │
  ├──HTTP GET /messages ────────────────────►│
  │                                           ├─ Consulta DB
  │                                           ├─ No hay nuevos
  │◄──200 OK: [] ─────────────────────────────┤
  │                                           │
  │  [Espera 2 segundos]                      │
  │                                           │
  ├──HTTP GET /messages ────────────────────►│
  │                                           ├─ Consulta DB
  │                                           ├─ ¡HAY nuevo!
  │◄──200 OK: [msg] ──────────────────────────┤
  │                                           │

❌ Problemas:
   - Peticiones constantes (99% vacías)
   - Alta latencia (hasta 2 seg de retraso)
   - Desperdicio de ancho de banda
   - Carga innecesaria en servidor/DB


WEBSOCKET (Eficiente):
═════════════════════

Cliente                                    Servidor
  │                                           │
  ├──WS Handshake (HTTP Upgrade) ───────────►│
  │◄──101 Switching Protocols ────────────────┤
  │                                           │
  │  [Conexión persistente establecida]       │
  │◄═════════════════════════════════════════►│
  │                                           │
  │                    Cuando hay mensaje nuevo:
  │                                           │
  │◄──Evento: newMessage ──────────────────────┤
  │    { id: 1, text: "Hola" }                │
  │                                           │
  │                    Inmediatamente después:
  │                                           │
  │◄──Evento: newMessage ──────────────────────┤
  │    { id: 2, text: "¿Qué tal?" }           │
  │                                           │
  │  Cliente también puede enviar:            │
  │──Evento: sendMessage ─────────────────────►│
  │    { text: "Bien!" }                       │
  │                                           │

✅ Ventajas:
   - Push instantáneo (latencia <50ms)
   - Sin peticiones innecesarias
   - Eficiencia de recursos
   - Bidireccional nativo
```

---

## 6. CICLO DE VIDA COMPLETO DE UN MENSAJE

```
┌────────────────────────────────────────────────────────────────┐
│  PASO 1: Usuario escribe mensaje                              │
└────────────────────────────────────────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────────────┐
│  Cliente (JavaScript)                                          │
│                                                                │
│  function sendMessage() {                                      │
│    const text = input.value;                                   │
│    socket.emit('sendMessage', {                                │
│      message: text,                                            │
│      room: 'general'                                           │
│    });                                                         │
│  }                                                             │
└────────────────────────┬───────────────────────────────────────┘
                         │ Evento: sendMessage
                         │ Payload: { message: "Hola", room: "general" }
                         ▼
┌────────────────────────────────────────────────────────────────┐
│  Servidor - ChatGateway                                        │
│                                                                │
│  @UseGuards(WsAuthGuard)        ← (1) Valida autenticación    │
│  @UsePipes(ValidationPipe)      ← (2) Valida DTO              │
│  @SubscribeMessage('sendMessage')                              │
│  handleMessage(                                                │
│    @MessageBody() data: SendMessageDto,                        │
│    @ConnectedSocket() client: Socket                           │
│  ) {                                                           │
│                                                                │
│    // (3) Extrae usuario del socket                           │
│    const user = this.connectedClients.get(client.id);          │
│                                                                │
│    // (4) Crea objeto Message                                 │
│    const message: Message = {                                  │
│      id: Date.now().toString(),                                │
│      content: data.message,                                    │
│      username: user.username,                                  │
│      userId: user.userId,                                      │
│      room: data.room,                                          │
│      timestamp: new Date(),                                    │
│      type: 'user'                                              │
│    };                                                          │
│                                                                │
│    // (5) Guarda mensaje (en producción: DB)                  │
│    this.messages.push(message);                                │
│                                                                │
│    // (6) Emite a sala específica                             │
│    this.server.to(data.room).emit('newMessage', message);      │
│                                                                │
│    return { success: true };                                   │
│  }                                                             │
└────────────────────────┬───────────────────────────────────────┘
                         │ Broadcast: newMessage
                         │ Solo a clientes en room 'general'
                         ▼
    ┌────────────────────┴────────────────────┐
    │                                          │
    ▼                                          ▼
┌──────────────────┐                  ┌──────────────────┐
│  Cliente Alice   │                  │  Cliente Bob     │
│  (en 'general')  │                  │  (en 'general')  │
│                  │                  │                  │
│  socket.on('newMessage', (msg) => { │
│    displayMessage(msg);              │
│  });                                 │
│                                      │
│  Muestra en UI:                      │
│  ┌──────────────────────────────┐    │
│  │ Alice: Hola                   │    │
│  │ 14:30                         │    │
│  └──────────────────────────────┘    │
└──────────────────────────────────────┘
```

---

## 7. ESTRUCTURA DE DATOS EN MEMORIA

```
┌─────────────────────────────────────────────────────────────────┐
│                     ChatGateway - Estado                        │
│                                                                 │
│  connectedClients: Map<socketId, ConnectedClient>               │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ "abc123" → {                                               │ │
│  │   id: "abc123",                                            │ │
│  │   userId: "user_001",                                      │ │
│  │   username: "Alice",                                       │ │
│  │   rooms: Set(['general', 'proyecto'])                      │ │
│  │ }                                                          │ │
│  │                                                            │ │
│  │ "def456" → {                                               │ │
│  │   id: "def456",                                            │ │
│  │   userId: "user_002",                                      │ │
│  │   username: "Bob",                                         │ │
│  │   rooms: Set(['general', 'ayuda'])                         │ │
│  │ }                                                          │ │
│  └───────────────────────────────────────────────────────────┘ │
│                                                                 │
│  messages: Message[]                                            │
│  ┌───────────────────────────────────────────────────────────┐ │
│  │ [                                                          │ │
│  │   {                                                        │ │
│  │     id: "1701234567890",                                   │ │
│  │     content: "Hola a todos",                               │ │
│  │     username: "Alice",                                     │ │
│  │     userId: "user_001",                                    │ │
│  │     room: "general",                                       │ │
│  │     timestamp: "2024-11-24T14:30:00.000Z",                │ │
│  │     type: "user"                                           │ │
│  │   },                                                       │ │
│  │   {                                                        │ │
│  │     id: "1701234567891",                                   │ │
│  │     content: "¿Alguien necesita ayuda?",                  │ │
│  │     username: "Bob",                                       │ │
│  │     userId: "user_002",                                    │ │
│  │     room: "ayuda",                                         │ │
│  │     timestamp: "2024-11-24T14:31:00.000Z",                │ │
│  │     type: "user"                                           │ │
│  │   }                                                        │ │
│  │ ]                                                          │ │
│  └───────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘

NOTA: En producción, esto estaría en una base de datos:
- connectedClients → Redis (para múltiples instancias)
- messages → MongoDB/PostgreSQL (persistencia)
```

---

## 8. SEGURIDAD - CAPAS DE PROTECCIÓN

```
┌─────────────────────────────────────────────────────────────────┐
│                      Cliente envía evento                       │
│                 socket.emit('sendMessage', {...})               │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  CAPA 1: Validación de Conexión                                 │
│  ─────────────────────────────                                  │
│  handleConnection(client: Socket) {                             │
│    const token = client.handshake.auth?.token;                  │
│    if (!token || !validateToken(token)) {                       │
│      client.disconnect(); ❌                                    │
│    }                                                            │
│  }                                                              │
└────────────────────────────┬────────────────────────────────────┘
                             │ ✅ Token válido
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  CAPA 2: Guard de Autenticación                                 │
│  ────────────────────────────                                   │
│  @UseGuards(WsAuthGuard)                                        │
│  │                                                              │
│  ├─ Extrae token del socket                                    │
│  ├─ Valida con authService.validateToken()                     │
│  ├─ Si inválido: throw WsException ❌                          │
│  └─ Si válido: adjunta user a socket.data ✅                   │
└────────────────────────────┬────────────────────────────────────┘
                             │ ✅ Usuario autenticado
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  CAPA 3: Validación de DTO                                      │
│  ──────────────────────────                                     │
│  @UsePipes(new ValidationPipe())                                │
│  @MessageBody() data: SendMessageDto                            │
│  │                                                              │
│  ├─ Valida tipos con class-validator                           │
│  ├─ Verifica @IsString, @IsNotEmpty, etc.                      │
│  ├─ Si inválido: rechaza evento ❌                             │
│  └─ Si válido: continúa ✅                                     │
└────────────────────────────┬────────────────────────────────────┘
                             │ ✅ Datos válidos
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  CAPA 4: Lógica de Negocio                                      │
│  ───────────────────────────                                    │
│  handleMessage(data, client) {                                  │
│    // Sanitizar contenido (prevenir XSS)                       │
│    const sanitized = DOMPurify.sanitize(data.message);          │
│                                                                 │
│    // Verificar permisos adicionales                           │
│    if (!hasPermission(client, data.room)) {                     │
│      throw new WsException('Sin permisos'); ❌                 │
│    }                                                            │
│                                                                 │
│    // Rate limiting (prevenir spam)                            │
│    if (isSpamming(client)) {                                    │
│      throw new WsException('Demasiados mensajes'); ❌          │
│    }                                                            │
│                                                                 │
│    // Procesar mensaje ✅                                      │
│  }                                                              │
└────────────────────────────┬────────────────────────────────────┘
                             │ ✅ Todo OK
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  Mensaje emitido a destinatarios                                │
│  this.server.to(room).emit('newMessage', message);              │
└─────────────────────────────────────────────────────────────────┘
```

---

## LEYENDA DE SÍMBOLOS

```
├─   Rama de flujo
└─   Final de rama
│    Continuación vertical
▼    Flujo hacia abajo
►    Flujo hacia la derecha
◄    Flujo hacia la izquierda
✅   Exitoso / Permitido
❌   Error / Rechazado
⚠️   Advertencia
🔒   Seguridad
🔑   Autenticación
📡   Comunicación
💾   Almacenamiento
```

---

**Estos diagramas te ayudarán a explicar visualmente el proyecto durante la sustentación.**
