import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';

/**
 * CONTROLADOR DE AUTENTICACIÓN (REST API)
 * 
 * CONCEPTO: HTTP vs WebSocket
 * - Este controlador usa HTTP tradicional (REST)
 * - Útil para autenticación inicial (login/registro)
 * - Después de obtener el token, el cliente lo usa para WebSocket
 * 
 * ENDPOINTS:
 * POST /auth/register - Crear nuevo usuario
 * POST /auth/login - Iniciar sesión
 */
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }
}
