import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';
import { AuthModule } from '../auth/auth.module';

/**
 * MÓDULO DE CHAT
 * 
 * Importa AuthModule para:
 * - Validar tokens JWT en el Gateway
 * - Usar AuthService en el Guard
 * 
 * Providers:
 * - ChatGateway: El WebSocket Gateway principal
 * 
 * CONCEPTO: Inyección de Dependencias
 * NestJS automáticamente proporciona AuthService al Gateway
 * porque AuthModule lo exporta y ChatModule lo importa
 */
@Module({
  imports: [AuthModule],
  providers: [ChatGateway],
})
export class ChatModule {}
