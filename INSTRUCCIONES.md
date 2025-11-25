# Instrucciones de Ejecución

## 🚀 Cómo ejecutar el proyecto

### 1. Instalar dependencias

```powershell
npm install
```

Esto instalará todas las dependencias necesarias:
- NestJS core y platform
- Socket.IO para WebSockets
- JWT para autenticación
- bcrypt para hasheo de contraseñas
- class-validator para validación de DTOs

### 2. Configurar variables de entorno

El archivo `.env` ya está configurado con valores por defecto:

```env
PORT=3000
JWT_SECRET=tu_secret_key_super_seguro_cambiar_en_produccion
JWT_EXPIRATION=24h
CORS_ORIGIN=http://localhost:4200,http://localhost:3001
```

**⚠️ IMPORTANTE:** En producción, cambia `JWT_SECRET` por una clave secreta fuerte.

### 3. Iniciar el servidor

**Modo desarrollo (con hot-reload):**
```powershell
npm run start:dev
```

**Modo producción:**
```powershell
npm run build
npm run start:prod
```

Verás en consola:
```
🚀 Servidor corriendo en http://localhost:3000
🔌 WebSocket Gateway disponible en ws://localhost:3000
🔌 WebSocket Gateway inicializado
📡 Escuchando conexiones...
```

### 4. Abrir el cliente

Existen varias opciones:

#### Opción A: HTML Cliente Incluido (Recomendado para demo rápida)

1. Abrir el archivo `client/index.html` directamente en tu navegador
2. Registrar un usuario
3. Abrir una segunda ventana/pestaña (modo incógnito o navegador diferente)
4. Registrar otro usuario
5. Enviar mensajes y ver comunicación en tiempo real

#### Opción B: Servir con servidor HTTP simple

```powershell
# Instalar servidor HTTP global (si no lo tienes)
npm install -g http-server

# Desde la carpeta del proyecto
cd client
http-server -p 8080

# Abrir http://localhost:8080 en tu navegador
```

#### Opción C: Cliente React/Angular/Vue (para desarrollo avanzado)

Ver sección de "Comunicación cliente-servidor" en README.md para ejemplos de integración.

### 5. Probar la funcionalidad

**Flujo de prueba:**

1. **Registro de usuarios:**
   - Usuario 1: `alice` / `password123`
   - Usuario 2: `bob` / `password123`

2. **Chat global:**
   - Ambos usuarios envían mensajes
   - Verifica que ambos reciben mensajes instantáneamente

3. **Salas:**
   - Usuario 1 crea sala `proyecto`
   - Usuario 2 se une a `proyecto`
   - Envían mensajes en esa sala
   - Los mensajes solo los ven usuarios en la sala

4. **Indicador de escritura:**
   - Un usuario empieza a escribir
   - El otro ve "Usuario está escribiendo..."

5. **Desconexión:**
   - Cierra una ventana
   - El otro usuario ve notificación "Usuario se ha desconectado"

### 6. Monitorear logs del servidor

En la terminal donde ejecutaste `npm run start:dev`, verás logs como:

```
[ChatGateway] 🔗 Cliente intentando conectar: abc123xyz
[ChatGateway] ✅ Usuario conectado: alice (abc123xyz)
[ChatGateway] 💬 Mensaje de alice: "Hola a todos"
[ChatGateway] 🚪 alice se unió a sala: proyecto
[ChatGateway] 👋 Usuario desconectado: bob
```

---

## 🧪 Testing Manual

### Probar REST API con cURL

**Registro:**
```powershell
curl -X POST http://localhost:3000/auth/register `
  -H "Content-Type: application/json" `
  -d '{\"username\":\"testuser\",\"password\":\"test123\"}'
```

**Login:**
```powershell
curl -X POST http://localhost:3000/auth/login `
  -H "Content-Type: application/json" `
  -d '{\"username\":\"testuser\",\"password\":\"test123\"}'
```

Recibirás:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "1234567890",
    "username": "testuser"
  }
}
```

### Probar WebSocket con Postman

1. Crear nueva **WebSocket Request**
2. URL: `ws://localhost:3000/socket.io/?EIO=4&transport=websocket`
3. En **Messages**, enviar handshake:
   ```
   40{"auth":{"token":"TU_JWT_TOKEN_AQUI"}}
   ```
4. Enviar evento:
   ```
   42["sendMessage",{"message":"Test desde Postman","room":"general"}]
   ```

---

## 🐛 Troubleshooting

### Error: "Cannot find module '@nestjs/common'"

**Solución:**
```powershell
rm -rf node_modules
rm package-lock.json
npm install
```

### Error: CORS en el navegador

**Solución:** Verifica que el origen del cliente esté en `CORS_ORIGIN` del `.env`:
```env
CORS_ORIGIN=http://localhost:8080,http://localhost:4200
```

### Error: "Token inválido" en WebSocket

**Causa:** Token JWT expirado o incorrecto.

**Solución:**
1. Haz login de nuevo para obtener token fresco
2. Verifica que el token se esté enviando correctamente en `handshake.auth.token`

### Puerto 3000 ya en uso

**Solución:**
```powershell
# Cambiar puerto en .env
PORT=3001
```

---

## 📚 Próximos Pasos

- [ ] Implementar persistencia con MongoDB/PostgreSQL
- [ ] Agregar mensajes privados 1-a-1
- [ ] Implementar envío de archivos/imágenes
- [ ] Agregar reacciones a mensajes
- [ ] Implementar encriptación end-to-end
- [ ] Agregar indicadores de "leído"
- [ ] Implementar rate limiting con @nestjs/throttler
- [ ] Deploy a producción con Redis Adapter

---

**¿Preguntas?** Consulta el README.md completo para documentación detallada.
