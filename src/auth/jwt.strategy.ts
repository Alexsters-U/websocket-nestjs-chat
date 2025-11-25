import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from './interfaces/auth.interface';

/**
 * ESTRATEGIA JWT PARA PASSPORT
 * 
 * CONCEPTO: Passport es una librería de autenticación
 * Esta estrategia define CÓMO extraer y validar el token JWT
 * 
 * FUNCIONAMIENTO:
 * 1. Extrae el token del header Authorization: Bearer <token>
 * 2. Verifica la firma con JWT_SECRET
 * 3. Si es válido, devuelve el payload decodificado
 * 4. Este payload se adjunta al request como request.user
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'default_secret_key',
    });
  }

  /**
   * Este método se ejecuta automáticamente si el token es válido
   * El retorno se asigna a request.user
   */
  async validate(payload: JwtPayload) {
    return {
      userId: payload.sub,
      username: payload.username,
    };
  }
}
