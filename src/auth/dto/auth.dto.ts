import { IsString, IsNotEmpty, MinLength } from 'class-validator';

/**
 * DTOs (Data Transfer Objects)
 * 
 * CONCEPTO CLAVE: Los DTOs definen la estructura de datos que viaja entre cliente-servidor
 * Usan decoradores de class-validator para validación automática
 * Esto previene inyecciones y datos malformados
 */

export class RegisterDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre de usuario es requerido' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  username: string;

  @IsString()
  @IsNotEmpty({ message: 'La contraseña es requerida' })
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password: string;
}

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
