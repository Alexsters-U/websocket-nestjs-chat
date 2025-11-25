# 💻 EJEMPLOS DE CÓDIGO PARA LA SUSTENTACIÓN

Este archivo contiene fragmentos de código clave que puedes mostrar y explicar durante la presentación.

---

## 1. DECORADOR @WebSocketGateway - Configuración Básica

```typescript
/**
 * ¿QUÉ ES UN GATEWAY?
 * Es el punto de entrada para conexiones WebSocket.
 * Similar a un Controller pero para WebSocket en lugar de HTTP.
 */

@WebSocketGateway({
  cors: {
    origin: ['http://localhost:4200'],  // Dominios permitidos
    credentials: true                    // Permite cookies/auth
  }
})
export class ChatGateway {
  @WebSocketServer()
  server: Server;  // Instancia de Socket.IO
}
```

**PUNTOS CLAVE PARA EXPLICAR:**
- `@WebSocketGateway()` convierte la clase en un Gateway
- CORS es fundamental para permitir conexiones cross-origin
- `@WebSocketServer()` inyecta la instancia del servidor Socket.IO

---

## 2. CICLO DE VIDA - Conexión y Desconexión

```typescript
/**
 * INTERFACES DEL CICLO DE VIDA
 * Estos métodos se ejecutan automáticamente en momentos específicos
 */

export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  
  // Se ejecuta cuando un cliente se conecta
  async handleConnection(client: Socket) {
    console.log(`Cliente conectado: ${client.id}`);
    
    // Extraer y validar token JWT del handshake
    const token = client.handshake.auth?.token;
    const user = await this.authService.validateToken(token);
    
    if (!user) {
      console.log('Token inválido, rechazando conexión');
      client.disconnect();  // Cerrar conexión
      return;
    }
    
    // Registrar cliente autenticado
    this.connectedClients.set(client.id, {
      id: client.id,
      userId: user.id,
      username: user.username,
      rooms: new Set()
    });
    
    // Enviar bienvenida personalizada
    client.emit('welcome', {
      message: `¡Bienvenido ${user.username}!`,
      userId: user.id
    });
    
    // Notificar a todos los demás usuarios
    client.broadcast.emit('userConnected', {
      username: user.username
    });
  }
  
  // Se ejecuta cuando un cliente se desconecta
  handleDisconnect(client: Socket) {
    console.log(`Cliente desconectado: ${client.id}`);
    
    const user = this.connectedClients.get(client.id);
    if (user) {
      // Notificar a todos
      this.server.emit('userDisconnected', {
        username: user.username
      });
      
      // Limpiar registro
      this.connectedClients.delete(client.id);
    }
  }
}
```

**PUNTOS CLAVE:**
- `handleConnection`: Primera validación de seguridad
- Extraer token del `handshake` (no del evento)
- `client.emit()`: Envía solo a ese cliente
- `client.broadcast.emit()`: Envía a todos EXCEPTO ese cliente
- `this.server.emit()`: Envía a TODOS los clientes

---

## 3. ESCUCHAR EVENTOS - @SubscribeMessage

```typescript
/**
 * DECORADOR @SubscribeMessage
 * Define qué evento del cliente escuchar
 * Similar a @Post, @Get en REST pero para WebSocket
 */

@SubscribeMessage('sendMessage')
handleMessage(
  @MessageBody() data: SendMessageDto,      // Payload del evento
  @ConnectedSocket() client: Socket         // Socket del emisor
) {
  // Obtener información del usuario emisor
  const user = this.connectedClients.get(client.id);
  
  if (!user) {
    return { error: 'Usuario no autenticado' };
  }
  
  // Crear mensaje
  const message: Message = {
    id: Date.now().toString(),
    content: data.message,
    username: user.username,
    userId: user.userId,
    room: data.room || null,
    timestamp: new Date(),
    type: 'user'
  };
  
  // Guardar mensaje (en producción: base de datos)
  this.messages.push(message);
  
  // EMISIÓN DE EVENTOS - 4 formas diferentes:
  
  if (data.room) {
    // 1. Enviar SOLO a una sala específica
    this.server.to(data.room).emit('newMessage', message);
  } else {
    // 2. Enviar a TODOS los clientes
    this.server.emit('newMessage', message);
  }
  
  // 3. Enviar solo al emisor
  // client.emit('messageSent', { success: true });
  
  // 4. Enviar a todos EXCEPTO el emisor
  // client.broadcast.emit('newMessage', message);
  
  // Retornar respuesta al cliente
  return { success: true, messageId: message.id };
}
```

**PUNTOS CLAVE:**
- `@MessageBody()`: Como `@Body()` en REST
- `@ConnectedSocket()`: Acceso al socket del cliente
- 4 formas de emitir eventos (explicar diferencias)
- Retorno opcional: respuesta directa al emisor

---

## 4. GUARDS - Seguridad en WebSocket

```typescript
/**
 * GUARD DE AUTENTICACIÓN WEBSOCKET
 * Protege eventos de usuarios no autenticados
 */

@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(private authService: AuthService) {}
  
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Cambiar contexto de HTTP a WebSocket
    const client: Socket = context.switchToWs().getClient();
    
    // Extraer token
    const token = 
      client.handshake.auth?.token ||
      client.handshake.headers?.authorization?.split(' ')[1];
    
    if (!token) {
      throw new WsException('Token no proporcionado');
    }
    
    // Validar token
    const user = await this.authService.validateToken(token);
    
    if (!user) {
      throw new WsException('Token inválido o expirado');
    }
    
    // Adjuntar usuario validado al socket
    // Ahora está disponible en el handler sin re-validar
    client.data.user = user;
    
    return true;  // Permitir acceso
  }
}

/**
 * USO DEL GUARD
 */

@UseGuards(WsAuthGuard)  // ← Protege este evento
@SubscribeMessage('sendMessage')
handleMessage(
  @MessageBody() data: SendMessageDto,
  @ConnectedSocket() client: Socket
) {
  // client.data.user ya está disponible y validado
  const user = client.data.user;
  console.log(`Mensaje de ${user.username}`);
}
```

**PUNTOS CLAVE:**
- `CanActivate`: Interfaz de NestJS para Guards
- `context.switchToWs()`: Cambiar de HTTP a WebSocket context
- `WsException`: Excepción específica de WebSocket
- `client.data`: Almacenar datos custom en el socket

---

## 5. DTOs - Validación de Datos

```typescript
/**
 * DATA TRANSFER OBJECTS (DTOs)
 * Definen estructura y validaciones de datos
 */

import { IsString, IsNotEmpty, IsOptional, MaxLength } from 'class-validator';

export class SendMessageDto {
  @IsString({ message: 'El mensaje debe ser texto' })
  @IsNotEmpty({ message: 'El mensaje no puede estar vacío' })
  @MaxLength(500, { message: 'Máximo 500 caracteres' })
  message: string;
  
  @IsString()
  @IsOptional()  // No es obligatorio
  room?: string;
}

/**
 * USO CON VALIDACIÓN AUTOMÁTICA
 */

@UsePipes(new ValidationPipe())  // ← Activa validación automática
@SubscribeMessage('sendMessage')
handleMessage(@MessageBody() data: SendMessageDto) {
  // Si llegamos aquí, data ya está validado
  // Si no cumple validaciones, se lanza error automáticamente
}
```

**PUNTOS CLAVE:**
- Decoradores de `class-validator`
- `@UsePipes(ValidationPipe)`: Activa validación
- Mensajes personalizados de error
- `@IsOptional()`: Campos opcionales

---

## 6. ROOMS (SALAS) - Unirse y Salir

```typescript
/**
 * UNIRSE A UNA SALA
 * Las salas permiten segmentar comunicación
 */

@SubscribeMessage('joinRoom')
async handleJoinRoom(
  @MessageBody() data: { room: string },
  @ConnectedSocket() client: Socket
) {
  const user = this.connectedClients.get(client.id);
  
  if (!user) {
    return { error: 'Usuario no autenticado' };
  }
  
  // Unirse a la sala (Socket.IO lo maneja internamente)
  await client.join(data.room);
  
  // Registrar en nuestro estado
  user.rooms.add(data.room);
  
  console.log(`${user.username} se unió a sala: ${data.room}`);
  
  // Mensaje de sistema a la sala
  const systemMessage: Message = {
    id: Date.now().toString(),
    content: `${user.username} se unió a la sala`,
    username: 'Sistema',
    userId: 'system',
    room: data.room,
    timestamp: new Date(),
    type: 'system'
  };
  
  // Enviar SOLO a la sala
  this.server.to(data.room).emit('newMessage', systemMessage);
  
  // Notificar ingreso a la sala
  this.server.to(data.room).emit('userJoinedRoom', {
    room: data.room,
    userId: user.userId,
    username: user.username
  });
  
  return { success: true, room: data.room };
}

/**
 * SALIR DE UNA SALA
 */

@SubscribeMessage('leaveRoom')
async handleLeaveRoom(
  @MessageBody() data: { room: string },
  @ConnectedSocket() client: Socket
) {
  const user = this.connectedClients.get(client.id);
  
  if (!user) return { error: 'Usuario no autenticado' };
  
  // Salir de la sala
  await client.leave(data.room);
  user.rooms.delete(data.room);
  
  console.log(`${user.username} salió de sala: ${data.room}`);
  
  // Notificar a la sala
  this.server.to(data.room).emit('userLeftRoom', {
    room: data.room,
    userId: user.userId,
    username: user.username
  });
  
  return { success: true, room: data.room };
}

/**
 * ENVIAR MENSAJE A SALA ESPECÍFICA
 */

// Enviar a sala específica
this.server.to('general').emit('message', data);

// Enviar a sala excepto al emisor
client.to('general').emit('message', data);

// Enviar a múltiples salas
this.server.to('general').to('ayuda').emit('message', data);
```

**PUNTOS CLAVE:**
- `client.join(room)`: Unirse a sala
- `client.leave(room)`: Salir de sala
- `server.to(room).emit()`: Enviar a sala específica
- Un socket puede estar en múltiples salas
- Las salas son grupos lógicos manejados por Socket.IO

---

## 7. CLIENTE - Conexión con Autenticación

```javascript
/**
 * CLIENTE JAVASCRIPT - Conexión WebSocket
 */

// 1. Obtener token JWT vía REST API
async function login() {
  const response = await fetch('http://localhost:3000/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'alice',
      password: 'password123'
    })
  });
  
  const data = await response.json();
  const token = data.access_token;  // Guardar token
  
  // 2. Conectar WebSocket con token
  connectWebSocket(token);
}

// 3. Establecer conexión WebSocket
function connectWebSocket(token) {
  // Crear instancia de Socket.IO
  const socket = io('http://localhost:3000', {
    auth: {
      token: token  // ← CRUCIAL: Enviar token en auth
    },
    transports: ['websocket', 'polling']  // Métodos de conexión
  });
  
  // 4. Escuchar eventos de conexión
  socket.on('connect', () => {
    console.log('✅ Conectado al servidor WebSocket');
    console.log('Socket ID:', socket.id);
  });
  
  socket.on('disconnect', () => {
    console.log('❌ Desconectado del servidor');
  });
  
  socket.on('connect_error', (error) => {
    console.error('Error de conexión:', error.message);
    // Posiblemente token inválido
  });
  
  // 5. Escuchar eventos personalizados del servidor
  socket.on('welcome', (data) => {
    console.log('Bienvenida:', data.message);
    document.getElementById('username').textContent = data.username;
  });
  
  socket.on('newMessage', (message) => {
    console.log('Nuevo mensaje:', message);
    displayMessage(message);  // Mostrar en UI
  });
  
  socket.on('userConnected', (data) => {
    console.log(`${data.username} se conectó`);
    showNotification(`${data.username} se unió al chat`);
  });
  
  socket.on('userDisconnected', (data) => {
    console.log(`${data.username} se desconectó`);
    showNotification(`${data.username} salió del chat`);
  });
  
  // 6. Emitir eventos al servidor
  function sendMessage(text) {
    socket.emit('sendMessage', {
      message: text,
      room: 'general'
    }, (response) => {
      // Callback opcional: respuesta del servidor
      if (response.success) {
        console.log('Mensaje enviado:', response.messageId);
      } else {
        console.error('Error:', response.error);
      }
    });
  }
  
  // 7. Unirse a sala
  function joinRoom(roomName) {
    socket.emit('joinRoom', { room: roomName }, (response) => {
      if (response.success) {
        console.log(`Te uniste a ${roomName}`);
      }
    });
  }
  
  return socket;
}
```

**PUNTOS CLAVE:**
- Primero login HTTP → obtener token
- Luego conectar WebSocket con token en `auth`
- `socket.on()`: Escuchar eventos
- `socket.emit()`: Enviar eventos
- Callback opcional en `emit()` para respuesta

---

## 8. DIFERENCIA: HTTP vs WebSocket - Código Comparado

```typescript
/**
 * CASO: Obtener mensajes nuevos
 */

// ═══════════════════════════════════════════════════════════
// ENFOQUE HTTP (POLLING) - ❌ Ineficiente
// ═══════════════════════════════════════════════════════════

// SERVIDOR (REST API)
@Controller('messages')
export class MessagesController {
  @Get()
  getMessages() {
    // Cliente hace polling cada 2 segundos
    // 90% de las veces no hay mensajes nuevos
    return this.messagesService.findAll();
  }
}

// CLIENTE
setInterval(async () => {
  // Petición HTTP cada 2 segundos
  const response = await fetch('http://localhost:3000/messages');
  const messages = await response.json();
  
  // Verificar si hay nuevos
  if (messages.length > lastCount) {
    displayNewMessages(messages);
  }
}, 2000);  // ← Retraso de hasta 2 segundos


// ═══════════════════════════════════════════════════════════
// ENFOQUE WEBSOCKET - ✅ Eficiente y en tiempo real
// ═══════════════════════════════════════════════════════════

// SERVIDOR (Gateway)
@WebSocketGateway()
export class ChatGateway {
  // Cuando hay mensaje nuevo, el servidor EMPUJA al cliente
  handleNewMessage(message: Message) {
    // Push instantáneo a todos los clientes
    this.server.emit('newMessage', message);
  }
}

// CLIENTE
socket.on('newMessage', (message) => {
  // Recibe INMEDIATAMENTE cuando hay nuevo mensaje
  // Sin polling, sin esperas, sin peticiones innecesarias
  displayNewMessages([message]);
});
// ← Latencia <50ms, sin overhead
```

**COMPARACIÓN:**

| Aspecto | HTTP Polling | WebSocket |
|---------|--------------|-----------|
| Peticiones | 30 req/min | 0 req (push) |
| Latencia | Hasta 2 seg | <50 ms |
| Ancho de banda | Alto | Bajo |
| Carga servidor | Alta | Baja |

---

## 9. SEGURIDAD - Validación Completa

```typescript
/**
 * MÚLTIPLES CAPAS DE SEGURIDAD
 */

@Injectable()
export class ChatGateway {
  
  // CAPA 1: Validación en conexión
  async handleConnection(client: Socket) {
    const token = client.handshake.auth?.token;
    
    if (!this.isValidToken(token)) {
      client.disconnect();
      return;
    }
  }
  
  // CAPA 2: Guard de autenticación
  @UseGuards(WsAuthGuard)
  // CAPA 3: Validación de DTO
  @UsePipes(new ValidationPipe({
    whitelist: true,              // Remueve propiedades no definidas
    forbidNonWhitelisted: true,   // Lanza error si hay propiedades extra
    transform: true               // Transforma tipos automáticamente
  }))
  @SubscribeMessage('sendMessage')
  async handleMessage(
    @MessageBody() data: SendMessageDto,
    @ConnectedSocket() client: Socket
  ) {
    // CAPA 4: Sanitización de contenido
    const sanitizedContent = this.sanitizeHtml(data.message);
    
    // CAPA 5: Rate limiting
    if (this.isRateLimited(client)) {
      throw new WsException('Demasiados mensajes. Espera un momento.');
    }
    
    // CAPA 6: Verificación de permisos
    if (data.room && !this.hasRoomAccess(client, data.room)) {
      throw new WsException('No tienes acceso a esta sala');
    }
    
    // CAPA 7: Validación de longitud
    if (sanitizedContent.length > 500) {
      throw new WsException('Mensaje demasiado largo');
    }
    
    // Todo validado, procesar mensaje
    this.processMessage(sanitizedContent, client);
  }
  
  // Método de sanitización
  private sanitizeHtml(content: string): string {
    // Escapar HTML para prevenir XSS
    return content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  }
  
  // Rate limiting simple
  private rateLimitMap = new Map<string, number[]>();
  
  private isRateLimited(client: Socket): boolean {
    const now = Date.now();
    const userMessages = this.rateLimitMap.get(client.id) || [];
    
    // Filtrar mensajes del último minuto
    const recentMessages = userMessages.filter(time => now - time < 60000);
    
    // Límite: 20 mensajes por minuto
    if (recentMessages.length >= 20) {
      return true;
    }
    
    recentMessages.push(now);
    this.rateLimitMap.set(client.id, recentMessages);
    return false;
  }
}
```

**CAPAS DE SEGURIDAD:**
1. ✅ Validación de conexión (token en handshake)
2. ✅ Guard de autenticación
3. ✅ Validación de DTO (tipos y estructura)
4. ✅ Sanitización de contenido (prevenir XSS)
5. ✅ Rate limiting (prevenir spam)
6. ✅ Verificación de permisos (acceso a salas)
7. ✅ Validación de longitud

---

## 10. EJEMPLO REAL - Indicador "Escribiendo..."

```typescript
/**
 * CASO DE USO REAL: Indicador de escritura
 * Como WhatsApp, Telegram, Slack
 */

// ═══════════════════════════════════════════════════════════
// SERVIDOR
// ═══════════════════════════════════════════════════════════

@SubscribeMessage('typing')
handleTyping(
  @MessageBody() data: { room?: string; isTyping: boolean },
  @ConnectedSocket() client: Socket
) {
  const user = this.connectedClients.get(client.id);
  
  if (!user) return;
  
  const typingData = {
    userId: user.userId,
    username: user.username,
    isTyping: data.isTyping
  };
  
  if (data.room) {
    // Enviar a sala específica, EXCEPTO al emisor
    // (el emisor ya sabe que está escribiendo)
    client.to(data.room).emit('userTyping', typingData);
  } else {
    // Broadcast global excepto al emisor
    client.broadcast.emit('userTyping', typingData);
  }
}

// ═══════════════════════════════════════════════════════════
// CLIENTE
// ═══════════════════════════════════════════════════════════

let typingTimeout;

// Detectar cuando usuario escribe
document.getElementById('messageInput').addEventListener('input', () => {
  // Emitir que está escribiendo
  socket.emit('typing', { 
    room: currentRoom, 
    isTyping: true 
  });
  
  // Cancelar timeout anterior
  clearTimeout(typingTimeout);
  
  // Después de 2 segundos sin escribir, emitir que paró
  typingTimeout = setTimeout(() => {
    socket.emit('typing', { 
      room: currentRoom, 
      isTyping: false 
    });
  }, 2000);
});

// Escuchar indicador de otros usuarios
socket.on('userTyping', (data) => {
  const indicator = document.getElementById('typingIndicator');
  
  if (data.isTyping) {
    indicator.textContent = `${data.username} está escribiendo...`;
    indicator.style.display = 'block';
  } else {
    indicator.style.display = 'none';
  }
});
```

**CONCEPTO IMPORTANTE:**
- Eventos **efímeros** (no se guardan)
- `client.broadcast`: No enviar al emisor
- Timeout para ocultar indicador
- Uso de `client.to(room)`: Solo a sala específica

---

## RESUMEN DE PATRONES CLAVE

```typescript
// 1. Emitir a un cliente específico
client.emit('evento', data);

// 2. Emitir a todos
this.server.emit('evento', data);

// 3. Emitir a todos excepto emisor
client.broadcast.emit('evento', data);

// 4. Emitir a una sala
this.server.to('roomName').emit('evento', data);

// 5. Emitir a una sala excepto emisor
client.to('roomName').emit('evento', data);

// 6. Emitir a múltiples salas
this.server.to('room1').to('room2').emit('evento', data);

// 7. Emitir con callback (ACK)
socket.emit('evento', data, (response) => {
  console.log('Respuesta del servidor:', response);
});
```

---

**Usa estos ejemplos durante tu sustentación para demostrar comprensión profunda del código.**
