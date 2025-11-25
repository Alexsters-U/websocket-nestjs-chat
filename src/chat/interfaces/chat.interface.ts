/**
 * INTERFAZ DE MENSAJE
 * 
 * Estructura de un mensaje en el chat
 */
export interface Message {
  id: string;
  content: string;
  username: string;
  userId: string;
  room: string | null;
  timestamp: Date;
  type: 'user' | 'system'; // Mensajes de usuario vs sistema
}

/**
 * INTERFAZ DE CLIENTE CONECTADO
 * 
 * Información de cada usuario conectado al WebSocket
 */
export interface ConnectedClient {
  id: string;        // Socket ID
  userId: string;    // ID del usuario autenticado
  username: string;  // Nombre para mostrar
  rooms: Set<string>; // Salas a las que pertenece
}
