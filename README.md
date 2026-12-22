# Umbra Runner

> Un runner de plataformas 2D ambientado en una ciudad cyberpunk-gótica.
> Un personaje misterioso corre por tejados y callejones entre neones y niebla.

![Estado](https://img.shields.io/badge/estado-en%20desarrollo-yellow)
![Licencia](https://img.shields.io/badge/licencia-MIT-blue)

## 🎮 Sobre el proyecto

**Umbra Runner** es un juego web de plataformas 2D hecho con **JavaScript vanilla y Canvas 2D**, sin dependencias ni frameworks, optimizado para rendir en dispositivos móviles.

### Características (en progreso)
- Movimiento de plataformas con *game feel* cuidado (coyote time, jump buffer, squash & stretch)
- Estética cyberpunk-gótica con parallax multicapa
- Nivel diseñado a mano con hazards, coleccionables y récord local
- Optimizado para móvil: resolución lógica fija, pooling de objetos, sin librerías

## 🛠️ Stack

- HTML5 + CSS3
- JavaScript (ES Modules)
- Canvas 2D API

## 🚀 Cómo ejecutarlo en local

Los módulos ES requieren servidor local (no funciona abriendo `index.html` directo):

```bash
# Opción 1: Python
python3 -m http.server 8000

# Opción 2: Node
npx serve .

# Opción 3: VS Code
# Extensión "Live Server" → botón "Go Live"
