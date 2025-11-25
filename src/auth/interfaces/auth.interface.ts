/**
 * INTERFAZ DE USUARIO
 * 
 * Define la estructura de un usuario en la aplicación
 * En producción, esto vendría de una base de datos
 * Para este ejemplo, usamos almacenamiento en memoria
 */
export interface User {
  id: string;
  username: string;
  password: string; // En producción: hasheado con bcrypt
  createdAt: Date;
}

/**
 * PAYLOAD DEL JWT
 * 
 * Información que se codifica dentro del token JWT
 * NO incluir datos sensibles (como contraseñas)
 */
export interface JwtPayload {
  sub: string;      // ID del usuario (subject)
  username: string; // Nombre para mostrar
  iat?: number;     // Issued at (timestamp de creación)
  exp?: number;     // Expiration (timestamp de expiración)
}
