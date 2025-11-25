import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';

/**
 * MÓDULO PRINCIPAL DE LA APLICACIÓN
 * 
 * Arquitectura modular de NestJS:
 * - AuthModule: Maneja autenticación y registro de usuarios
 * - ChatModule: Contiene el WebSocket Gateway y lógica de chat
 * 
 * Esta separación permite escalabilidad y mantenimiento claro
 */
@Module({
  imports: [
    AuthModule,  // Sistema de autenticación JWT
    ChatModule,  // Sistema de WebSockets y mensajería
  ],
})
export class AppModule {}
