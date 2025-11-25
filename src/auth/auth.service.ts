import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { User, JwtPayload } from './interfaces/auth.interface';
import { RegisterDto, LoginDto } from './dto/auth.dto';

/**
 * SERVICIO DE AUTENTICACIÓN
 * 
 * RESPONSABILIDADES:
 * 1. Registro de usuarios (hashing de contraseñas)
 * 2. Login y validación de credenciales
 * 3. Generación de tokens JWT
 * 4. Validación de tokens
 * 
 * CONCEPTO: JWT (JSON Web Token)
 * - Token firmado que contiene información del usuario
 * - Se envía en cada petición para autenticación
 * - NO requiere almacenar sesiones en servidor (stateless)
 * - Ideal para WebSockets porque permite auth sin cookies
 */
@Injectable()
export class AuthService {
  // Simulación de base de datos en memoria
  // En producción: usar MongoDB, PostgreSQL, etc.
  private users: User[] = [];

  constructor(private jwtService: JwtService) {}

  /**
   * REGISTRO DE USUARIO
   * Hashea la contraseña con bcrypt (seguridad fundamental)
   */
  async register(registerDto: RegisterDto) {
    // Verificar si usuario ya existe
    const existingUser = this.users.find(
      (u) => u.username === registerDto.username,
    );
    if (existingUser) {
      throw new UnauthorizedException('El usuario ya existe');
    }

    // Hashear contraseña (10 rounds de salt)
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    const newUser: User = {
      id: Date.now().toString(), // En producción: UUID
      username: registerDto.username,
      password: hashedPassword,
      createdAt: new Date(),
    };

    this.users.push(newUser);

    // Generar token JWT inmediatamente después del registro
    return this.generateToken(newUser);
  }

  /**
   * LOGIN DE USUARIO
   * Valida credenciales y genera token JWT
   */
  async login(loginDto: LoginDto) {
    const user = this.users.find((u) => u.username === loginDto.username);

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // Comparar contraseña hasheada
    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    return this.generateToken(user);
  }

  /**
   * GENERACIÓN DE TOKEN JWT
   * Crea un token firmado con la información del usuario
   */
  private generateToken(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        username: user.username,
      },
    };
  }

  /**
   * VALIDACIÓN DE TOKEN
   * Usado por el Guard de autenticación
   */
  async validateToken(token: string): Promise<User | null> {
    try {
      const payload = this.jwtService.verify<JwtPayload>(token);
      const user = this.users.find((u) => u.id === payload.sub);
      return user || null;
    } catch (error) {
      return null;
    }
  }

  /**
   * OBTENER USUARIO POR ID
   * Útil para el WebSocket Gateway
   */
  async getUserById(id: string): Promise<User | null> {
    return this.users.find((u) => u.id === id) || null;
  }
}
