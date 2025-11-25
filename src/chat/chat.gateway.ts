import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { WsAuthGuard } from './guards/ws-auth.guard';
import { SendMessageDto, JoinRoomDto, LeaveRoomDto, TypingDto } from './dto/chat.dto';
import { ConnectedClient, Message } from './interfaces/chat.interface';

/**
 * ═══════════════════════════════════════════════════════════════════════
 *                    WEBSOCKET GATEWAY - CORAZÓN DEL SISTEMA
 * ═══════════════════════════════════════════════════════════════════════
 * 
 * CONCEPTO FUNDAMENTAL: ¿Qué es un Gateway?
 * 
 * El Gateway es el punto de entrada para todas las conexiones WebSocket.
 * Piensa en él como un "controlador" pero para WebSockets en lugar de HTTP.
 * 
 * DIFERENCIAS CLAVE: WebSocket vs HTTP
 * ┌─────────────────┬──────────────────────┬──────────────────────┐
 * │   Característica│ HTTP (Tradicional)   │ WebSocket            │
 * ├─────────────────┼──────────────────────┼──────────────────────┤
 * │ Conexión        │ Request-Response     │ Bidireccional        │
 * │                 │ (cliente inicia)     │ (ambos pueden enviar)│
 * ├─────────────────┼──────────────────────┼──────────────────────┤
 * │ Persistencia    │ Efímera (cierra      │ Persistente (mantiene│
 * │                 │ tras respuesta)      │ conexión abierta)    │
 * ├─────────────────┼──────────────────────┼──────────────────────┤
 * │ Real-time       │ No (polling/SSE)     │ Sí (push instantáneo)│
 * ├─────────────────┼──────────────────────┼──────────────────────┤
 * │ Overhead        │ Headers en cada req. │ Handshake inicial    │
 * ├─────────────────┼──────────────────────┼──────────────────────┤
 * │ Uso ideal       │ CRUD, APIs REST      │ Chat, notificaciones,│
 * │                 │                      │ gaming, colaboración │
 * └─────────────────┴──────────────────────┴──────────────────────┘
 * 
 * DECORADOR @WebSocketGateway:
 * - cors: Configura CORS específico para WebSocket
 * - namespace: Podría ser '/chat' para segregar conexiones
 */
@WebSocketGateway({
  cors: {
    origin: true, // Permite todos los orígenes (incluye file://)
    credentials: true,
  },
})
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server; // Instancia del servidor Socket.IO

  private logger: Logger = new Logger('ChatGateway');
  
  // Almacenamiento en memoria de clientes y mensajes
  private connectedClients: Map<string, ConnectedClient> = new Map();
  private messages: Message[] = [];

  constructor(private authService: AuthService) {}

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    CICLO DE VIDA DEL GATEWAY
   * ═══════════════════════════════════════════════════════════════
   */

  /**
   * INICIALIZACIÓN DEL GATEWAY
   * Se ejecuta UNA VEZ cuando el servidor inicia
   */
  afterInit(server: Server) {
    this.logger.log('🔌 WebSocket Gateway inicializado');
    this.logger.log('📡 Escuchando conexiones...');
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: CONEXIÓN
   * ═══════════════════════════════════════════════════════════════
   * 
   * Se ejecuta cuando un cliente establece conexión WebSocket
   * 
   * FLUJO DE AUTENTICACIÓN:
   * 1. Cliente envía token en handshake (query o headers)
   * 2. Servidor valida token JWT
   * 3. Si válido: acepta conexión y registra cliente
   * 4. Si inválido: rechaza conexión (disconnect)
   * 
   * CONCEPTO IMPORTANTE: Handshake
   * Es el "apretón de manos" inicial HTTP que actualiza a WebSocket
   */
  async handleConnection(client: Socket) {
    try {
      this.logger.log(`🔗 Cliente intentando conectar: ${client.id}`);

      // Extraer token del handshake (enviado por el cliente)
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.split(' ')[1];

      if (!token) {
        this.logger.warn(`❌ Conexión rechazada: Sin token - ${client.id}`);
        client.disconnect();
        return;
      }

      // Validar token JWT
      const user = await this.authService.validateToken(token);
      
      if (!user) {
        this.logger.warn(`❌ Conexión rechazada: Token inválido - ${client.id}`);
        client.disconnect();
        return;
      }

      // Registrar cliente autenticado
      const connectedClient: ConnectedClient = {
        id: client.id,
        userId: user.id,
        username: user.username,
        rooms: new Set(),
      };

      this.connectedClients.set(client.id, connectedClient);

      this.logger.log(`✅ Usuario conectado: ${user.username} (${client.id})`);

      // Enviar mensaje de bienvenida al cliente
      client.emit('welcome', {
        message: `¡Bienvenido ${user.username}!`,
        userId: user.id,
        username: user.username,
      });

      // Notificar a todos que un usuario se conectó
      this.server.emit('userConnected', {
        userId: user.id,
        username: user.username,
        timestamp: new Date(),
      });

      // Enviar usuarios conectados actuales
      this.emitConnectedUsers();

    } catch (error) {
      this.logger.error(`❌ Error en conexión: ${error.message}`);
      client.disconnect();
    }
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: DESCONEXIÓN
   * ═══════════════════════════════════════════════════════════════
   * 
   * Se ejecuta cuando un cliente cierra la conexión
   * Limpia recursos y notifica a otros usuarios
   */
  async handleDisconnect(client: Socket) {
    const connectedClient = this.connectedClients.get(client.id);

    if (connectedClient) {
      this.logger.log(`👋 Usuario desconectado: ${connectedClient.username}`);

      // Notificar a todos
      this.server.emit('userDisconnected', {
        userId: connectedClient.userId,
        username: connectedClient.username,
        timestamp: new Date(),
      });

      // Eliminar de la lista
      this.connectedClients.delete(client.id);
      
      // Actualizar lista de usuarios
      this.emitConnectedUsers();
    }
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: ENVIAR MENSAJE
   * ═══════════════════════════════════════════════════════════════
   * 
   * DECORADOR @SubscribeMessage:
   * - Define qué evento escuchar del cliente
   * - Similar a @Post, @Get en HTTP pero para WebSocket
   * 
   * DECORADORES de parámetros:
   * - @MessageBody: El payload del evento (como @Body en HTTP)
   * - @ConnectedSocket: El socket del cliente emisor
   * 
   * CONCEPTO: Rooms (Salas)
   * - Permiten segmentar comunicación
   * - Un mensaje a una room solo lo reciben miembros de esa room
   * - Ideal para canales, conversaciones privadas, etc.
   */
  @UsePipes(new ValidationPipe())
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('sendMessage')
  async handleMessage(
    @MessageBody() sendMessageDto: SendMessageDto,
    @ConnectedSocket() client: Socket,
  ) {
    const connectedClient = this.connectedClients.get(client.id);

    if (!connectedClient) {
      return { error: 'Cliente no autenticado' };
    }

    // Crear mensaje
    const message: Message = {
      id: Date.now().toString(),
      content: sendMessageDto.message,
      username: connectedClient.username,
      userId: connectedClient.userId,
      room: sendMessageDto.room || null,
      timestamp: new Date(),
      type: 'user',
    };

    // Guardar mensaje
    this.messages.push(message);

    this.logger.log(
      `💬 Mensaje de ${connectedClient.username}: "${message.content}"${
        message.room ? ` en sala "${message.room}"` : ''
      }`,
    );

    // EMISIÓN DE EVENTOS - CONCEPTOS CLAVE:
    
    if (sendMessageDto.room) {
      // server.to(room).emit: Envía SOLO a usuarios en esa sala
      // Esto es cómo funcionan los "canales" o "grupos"
      this.server.to(sendMessageDto.room).emit('newMessage', message);
    } else {
      // server.emit: Envía a TODOS los clientes conectados (broadcast global)
      this.server.emit('newMessage', message);
    }

    return { success: true, messageId: message.id };
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: UNIRSE A SALA
   * ═══════════════════════════════════════════════════════════════
   * 
   * CONCEPTO DE ROOMS (SALAS):
   * 
   * Las salas son un concepto de Socket.IO que permite:
   * 1. Agrupar clientes en "canales" lógicos
   * 2. Enviar mensajes solo a miembros de una sala
   * 3. Un cliente puede estar en múltiples salas simultáneamente
   * 
   * CASOS DE USO:
   * - Salas de chat temáticas (#general, #ayuda, #random)
   * - Conversaciones privadas entre usuarios
   * - Canales de notificaciones por departamento
   * - Partidas de juegos multijugador
   */
  @UsePipes(new ValidationPipe())
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('joinRoom')
  async handleJoinRoom(
    @MessageBody() joinRoomDto: JoinRoomDto,
    @ConnectedSocket() client: Socket,
  ) {
    const connectedClient = this.connectedClients.get(client.id);

    if (!connectedClient) {
      return { error: 'Cliente no autenticado' };
    }

    // Socket.IO maneja las salas internamente
    await client.join(joinRoomDto.room);
    connectedClient.rooms.add(joinRoomDto.room);

    this.logger.log(
      `🚪 ${connectedClient.username} se unió a sala: ${joinRoomDto.room}`,
    );

    // Mensaje de sistema a la sala
    const systemMessage: Message = {
      id: Date.now().toString(),
      content: `${connectedClient.username} se unió a la sala`,
      username: 'Sistema',
      userId: 'system',
      room: joinRoomDto.room,
      timestamp: new Date(),
      type: 'system',
    };

    this.messages.push(systemMessage);

    // Notificar SOLO a la sala
    this.server.to(joinRoomDto.room).emit('newMessage', systemMessage);
    this.server.to(joinRoomDto.room).emit('userJoinedRoom', {
      room: joinRoomDto.room,
      userId: connectedClient.userId,
      username: connectedClient.username,
    });

    return { success: true, room: joinRoomDto.room };
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: SALIR DE SALA
   * ═══════════════════════════════════════════════════════════════
   */
  @UsePipes(new ValidationPipe())
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('leaveRoom')
  async handleLeaveRoom(
    @MessageBody() leaveRoomDto: LeaveRoomDto,
    @ConnectedSocket() client: Socket,
  ) {
    const connectedClient = this.connectedClients.get(client.id);

    if (!connectedClient) {
      return { error: 'Cliente no autenticado' };
    }

    await client.leave(leaveRoomDto.room);
    connectedClient.rooms.delete(leaveRoomDto.room);

    this.logger.log(
      `🚪 ${connectedClient.username} salió de sala: ${leaveRoomDto.room}`,
    );

    // Mensaje de sistema
    const systemMessage: Message = {
      id: Date.now().toString(),
      content: `${connectedClient.username} salió de la sala`,
      username: 'Sistema',
      userId: 'system',
      room: leaveRoomDto.room,
      timestamp: new Date(),
      type: 'system',
    };

    this.messages.push(systemMessage);

    this.server.to(leaveRoomDto.room).emit('newMessage', systemMessage);
    this.server.to(leaveRoomDto.room).emit('userLeftRoom', {
      room: leaveRoomDto.room,
      userId: connectedClient.userId,
      username: connectedClient.username,
    });

    return { success: true, room: leaveRoomDto.room };
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: USUARIO ESCRIBIENDO
   * ═══════════════════════════════════════════════════════════════
   * 
   * CASO DE USO: Indicador "Usuario está escribiendo..."
   * Típico en apps de mensajería (WhatsApp, Telegram, Slack)
   * 
   * CONCEPTO: Eventos efímeros
   * Estos eventos NO se guardan, solo se transmiten en tiempo real
   */
  @UsePipes(new ValidationPipe())
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('typing')
  async handleTyping(
    @MessageBody() typingDto: TypingDto,
    @ConnectedSocket() client: Socket,
  ) {
    const connectedClient = this.connectedClients.get(client.id);

    if (!connectedClient) {
      return;
    }

    const typingData = {
      userId: connectedClient.userId,
      username: connectedClient.username,
      isTyping: typingDto.isTyping === 'true',
    };

    if (typingDto.room) {
      // Enviar a sala específica EXCEPTO al emisor
      client.to(typingDto.room).emit('userTyping', typingData);
    } else {
      // Broadcast global EXCEPTO al emisor
      client.broadcast.emit('userTyping', typingData);
    }
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    EVENTO: OBTENER HISTORIAL
   * ═══════════════════════════════════════════════════════════════
   * 
   * CONCEPTO: Eventos síncronos
   * El cliente solicita datos y espera respuesta
   * Similar a una petición HTTP pero por WebSocket
   */
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('getMessages')
  async handleGetMessages(
    @MessageBody() data: { room?: string; limit?: number },
    @ConnectedSocket() client: Socket,
  ) {
    const limit = data.limit || 50;
    let messages = this.messages;

    if (data.room) {
      messages = messages.filter((m) => m.room === data.room);
    }

    // Devolver últimos N mensajes
    const recentMessages = messages.slice(-limit);

    return {
      messages: recentMessages,
      total: messages.length,
    };
  }

  /**
   * ═══════════════════════════════════════════════════════════════
   *                    MÉTODOS AUXILIARES
   * ═══════════════════════════════════════════════════════════════
   */

  /**
   * Emitir lista de usuarios conectados a todos los clientes
   */
  private emitConnectedUsers() {
    const users = Array.from(this.connectedClients.values()).map((client) => ({
      userId: client.userId,
      username: client.username,
      rooms: Array.from(client.rooms),
    }));

    this.server.emit('connectedUsers', users);
  }

  /**
   * Obtener estadísticas del servidor (útil para dashboard)
   */
  @UseGuards(WsAuthGuard)
  @SubscribeMessage('getStats')
  async handleGetStats() {
    return {
      connectedUsers: this.connectedClients.size,
      totalMessages: this.messages.length,
      rooms: this.getAllRooms(),
    };
  }

  private getAllRooms(): string[] {
    const roomsSet = new Set<string>();
    this.connectedClients.forEach((client) => {
      client.rooms.forEach((room) => roomsSet.add(room));
    });
    return Array.from(roomsSet);
  }
}
