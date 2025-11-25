import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';

/**
 * PUNTO DE ENTRADA DE LA APLICACIÓN
 * 
 * Aquí se configura el servidor NestJS con:
 * - CORS: Necesario para permitir conexiones WebSocket desde el frontend
 * - ValidationPipe: Valida automáticamente los DTOs con class-validator
 */
async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // CORS: Fundamental para WebSockets cross-origin
  // Permite que el cliente (frontend) se conecte desde otro dominio/puerto
  app.enableCors({
    origin: true, // Permite todos los orígenes (incluye file://)
    credentials: true, // Permite envío de cookies/headers de autenticación
  });

  // Validación global de DTOs (Data Transfer Objects)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Remueve propiedades no definidas en el DTO
      forbidNonWhitelisted: true, // Lanza error si hay propiedades extra
      transform: true, // Transforma tipos automáticamente
    }),
  );

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Servidor corriendo en http://localhost:${port}`);
  console.log(`🔌 WebSocket Gateway disponible en ws://localhost:${port}`);
}
bootstrap();
