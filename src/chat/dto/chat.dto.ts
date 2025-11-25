import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

/**
 * DTOs PARA EVENTOS DE WEBSOCKET
 * 
 * Cada evento que el cliente envía debe tener su DTO
 * Esto garantiza validación y tipado fuerte
 */

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  message: string;

  @IsString()
  @IsOptional()
  room?: string; // Si no hay room, es mensaje global
}

export class JoinRoomDto {
  @IsString()
  @IsNotEmpty()
  room: string;
}

export class LeaveRoomDto {
  @IsString()
  @IsNotEmpty()
  room: string;
}

export class TypingDto {
  @IsString()
  @IsOptional()
  room?: string;

  @IsString()
  @IsNotEmpty()
  isTyping: string; // 'true' o 'false' como string desde el cliente
}
