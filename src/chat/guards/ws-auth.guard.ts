import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { AuthService } from '../../auth/auth.service';

/**
 * ═══════════════════════════════════════════════════════════════════════
 *                    WEBSOCKET AUTHENTICATION GUARD
 * ═══════════════════════════════════════════════════════════════════════
 * 
 * CONCEPTO: Guards en NestJS
 * 
 * Los Guards son "guardias de seguridad" que protegen rutas/eventos.
 * Deciden si una petición puede continuar o debe ser rechazada.
 * 
 * DIFERENCIA: HTTP Guard vs WebSocket Guard
 * 
 * HTTP Guard:
 * - Protege endpoints REST (@Get, @Post, etc.)
 * - Lanza HttpException si falla
 * - Ejecuta en cada petición HTTP
 * 
 * WebSocket Guard:
 * - Protege eventos de WebSocket (@SubscribeMessage)
 * - Lanza WsException si falla
 * - Ejecuta en cada evento WebSocket
 * 
 * FLUJO DE AUTENTICACIÓN WEBSOCKET:
 * 
 * 1. Cliente envía evento (ej: 'sendMessage')
 * 2. Guard intercepta ANTES de llegar al handler
 * 3. Guard extrae token del cliente
 * 4. Guard valida token con AuthService
 * 5a. Si válido: Permite continuar al handler
 * 5b. Si inválido: Lanza WsException, evento rechazado
 * 
 * CONSIDERACIONES DE SEGURIDAD:
 * 
 * - NUNCA confiar en datos del cliente sin validación
 * - Siempre verificar token en cada evento sensible
 * - Usar Guards + DTOs para doble capa de seguridad
 * - Rate limiting para prevenir spam (no implementado aquí, pero recomendado)
 */
@Injectable()
export class WsAuthGuard implements CanActivate {
  constructor(private authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      // Obtener el socket del cliente desde el contexto
      const client: Socket = context.switchToWs().getClient();

      /**
       * EXTRACCIÓN DEL TOKEN:
       * 
       * En WebSocket, el token puede venir de diferentes lugares:
       * 1. client.handshake.auth.token (método recomendado)
       * 2. client.handshake.headers.authorization (Bearer token)
       * 3. client.handshake.query.token (menos seguro, evitar si es posible)
       * 
       * Preferir auth.token porque:
       * - No aparece en URLs (logs más seguros)
       * - Soporte nativo en socket.io client
       * - Más limpio y específico para auth
       */
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.split(' ')[1];

      if (!token) {
        throw new WsException('Token no proporcionado');
      }

      // Validar token con el servicio de autenticación
      const user = await this.authService.validateToken(token);

      if (!user) {
        throw new WsException('Token inválido o expirado');
      }

      /**
       * IMPORTANTE: Adjuntar usuario al socket
       * 
       * Guardamos el usuario validado en socket.data
       * Esto permite acceder al usuario en el handler sin re-validar:
       * 
       * @SubscribeMessage('evento')
       * handler(@ConnectedSocket() client: Socket) {
       *   const user = client.data.user; // Usuario ya validado
       * }
       */
      client.data.user = user;

      return true; // Permitir acceso

    } catch (error) {
      throw new WsException('No autorizado');
    }
  }
}
