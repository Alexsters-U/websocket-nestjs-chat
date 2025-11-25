import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

/**
 * MÓDULO DE AUTENTICACIÓN
 * 
 * Configura JWT con:
 * - Secret: Clave para firmar tokens (debe ser secreta en producción)
 * - Expiration: Tiempo de vida del token
 * 
 * EXPORTA AuthService para que ChatModule pueda usarlo
 * (necesario para validar tokens en WebSocket)
 */
@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'default_secret_key',
      signOptions: {
        expiresIn: process.env.JWT_EXPIRATION || '24h',
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtModule], // Exportar para usar en otros módulos
})
export class AuthModule {}
