# Dulce Capricho - Sistema digital de pedidos con POO

## 1. Requisitos

- Navegador actualizado (Chrome, Edge o Firefox).
- Node.js 18 o superior para ejecutar las pruebas automatizadas.
- No requiere instalar librerías externas para abrir el prototipo.

## 2. Cómo ejecutar el sistema

1. Abra `index.html` con el navegador.
2. Seleccione **Inicio / Menú** para realizar un pedido.
3. Use las credenciales de demostración:
   - Administrador: `admin` / `admin123`
   - Empleado: `empleado` / `empleado123`
4. El pago se realiza manualmente en el mostrador. El sistema no cobra
   en línea.

Los datos se guardan en el almacenamiento local del navegador. Por tanto,
esta versión es una demostración local y no sincroniza diferentes equipos.

## 3. Archivos

- `index.html`: estructura de las pantallas.
- `style.css`: estilos del prototipo original.
- `modelo.js`: clases del dominio, reglas y servicios de negocio.
- `script.js`: clase principal que conecta el modelo con la interfaz.
- `pruebas/modelo.test.js`: pruebas automatizadas del modelo.
- `logo-dulce-capricho.png`: imagen del prototipo.

## 4. Aplicación de los cuatro pilares de POO

### Encapsulamiento

`Producto` y `Pedido` utilizan atributos privados (`#id`, `#precio`,
`#estado`, entre otros). El exterior consulta sus datos mediante
propiedades y métodos. Las reglas de validación se ejecutan dentro de
las clases.

### Herencia

`Administrador` y `Empleado` heredan de `Usuario`, que representa el
concepto general de usuario del sistema.

### Abstracción

`Usuario` establece el contrato común `tienePermiso`. No se permite
crear directamente un objeto `Usuario`; se crean sus tipos concretos.
Los servicios ocultan los detalles de almacenamiento y de las reglas
operativas a la interfaz.

### Polimorfismo

`Administrador` y `Empleado` implementan `tienePermiso` de forma distinta.
La aplicación llama al mismo método sin necesitar conocer los detalles
internos de cada tipo de usuario.

## 5. Los cinco principios SOLID

- **S - Responsabilidad única:** `ServicioCatalogo` administra el
  catálogo; `ServicioPedidos` administra pedidos; `ServicioInventario`
  controla contenedores; `ServicioReportes` genera consultas de ventas;
  `RepositorioLocal` persiste datos.
- **O - Abierto/cerrado:** se pueden agregar nuevos tipos de usuario
  heredando de `Usuario` e implementando `tienePermiso`, sin modificar
  las clases existentes. La estructura de servicios permite ampliar
  funcionalidades separadas.
- **L - Sustitución de Liskov:** `Administrador` y `Empleado` pueden
  utilizarse donde se espera un `Usuario`, respetando el contrato
  `tienePermiso`.
- **I - Segregación de interfaces:** el sistema utiliza operaciones
  pequeñas y enfocadas por servicio. No se obliga al catálogo a generar
  reportes ni al servicio de pedidos a gestionar usuarios.
- **D - Inversión de dependencias:** `Repositorio` define el contrato de
  persistencia y `RepositorioLocal` lo implementa. Los servicios reciben
  el repositorio por el constructor, lo que permite sustituir el adaptador
  local por otro en una futura versión.

## 6. Reglas de negocio conservadas

- Cada comanda tiene un número consecutivo desde 1001.
- Un pedido vacío no se puede confirmar.
- Un producto con cero contenedores aparece agotado y no se agrega al
  carrito.
- Cada contenedor equivale a 10 kg.
- El inventario acepta cantidades enteras mayores o iguales a cero.
- La confirmación del pedido no descuenta automáticamente contenedores.
- Los estados son Recibido, En preparación, Listo para retirar y Entregado.
- La alerta de demora se activa después de 10 minutos, según el criterio
  de aceptación documentado para HU7. Este valor está en una constante.
- El pago es manual en el mostrador; no se procesa en línea.
- El empleado gestiona pedidos e inventario, pero no modifica el catálogo
  ni consulta reportes administrativos.
- El administrador gestiona el catálogo y consulta reportes.

## 7. Calidad del producto: ISO/IEC 25010:2023

La norma ISO/IEC 25010:2023 define un modelo de calidad de producto
compuesto por nueve características. La aplicación académica toma estas
características como referencia de diseño y evaluación; esto no significa
que el prototipo esté certificado por ISO.

| Característica | Aplicación y verificación en el proyecto |
|---|---|
| Adecuación funcional | Menú, carrito, pedidos, seguimiento, inventario, roles y reportes. Se verifica con pruebas de negocio. |
| Eficiencia de desempeño | Se busca actualizar las pantallas tras las operaciones sin recargar la página. No se afirma una prueba de carga concurrente. |
| Compatibilidad | Usa HTML, CSS y JavaScript ejecutables en navegadores modernos. |
| Capacidad de interacción | Formularios, mensajes, navegación y controles con etiquetas. |
| Fiabilidad | Validación de entradas, manejo de errores y persistencia local. |
| Seguridad | Separación de permisos en la interfaz y en las operaciones. Las claves de demostración no son seguridad de producción. |
| Mantenibilidad | Clases y servicios separados, nombres en español, constantes y pruebas automatizadas. |
| Flexibilidad | Repositorio inyectable y servicios separados que permiten ampliar la solución. |
| Seguridad operacional (safety) | Se impide confirmar pedidos vacíos y vender productos marcados como agotados. |

## 8. Pruebas y TDD

Las pruebas se ejecutan con Node.js desde esta carpeta:

```bash
node --test pruebas/modelo.test.js
```

Casos cubiertos: cálculo de totales, 20 comandas consecutivas sin
repetición, pedido vacío, validación de inventario, disponibilidad,
alerta después de 10 minutos, permisos por rol, autenticación, transición
de estados, reportes y persistencia. La prueba de 20 pedidos es secuencial;
no equivale a una prueba de 20 usuarios concurrentes.

TDD significa desarrollar mediante el ciclo **Rojo - Verde - Refactorizar**:

1. Rojo: escribir primero una prueba que describa el comportamiento
   esperado y comprobar que falla.
2. Verde: implementar el código mínimo para que la prueba pase.
3. Refactorizar: mejorar nombres, estructura y duplicación sin cambiar
   el comportamiento; ejecutar nuevamente todas las pruebas.

Las pruebas incluidas son pruebas automatizadas del modelo. Las pantallas
se deben probar adicionalmente en el navegador siguiendo las historias
 de usuario y sus criterios de aceptación.

## 9. Legibilidad y estilo

El código utiliza nombres en español, constantes para valores de negocio,
clases con responsabilidades definidas, validaciones centralizadas,
indentación de dos espacios y líneas de hasta 79 caracteres en los
archivos JavaScript.

## 10. Limitaciones conocidas

Esta versión conserva el alcance del prototipo: `localStorage` guarda
información en el navegador y no proporciona una base de datos compartida,
control de acceso seguro para producción ni concurrencia entre varios
usuarios/dispositivos. La aceptación de actualización en máximo 3 segundos
debe medirse en el entorno de ejecución; las pruebas unitarias no son una
prueba de rendimiento ni demuestran concurrencia. Las credenciales son demostrativas. Para operar
realmente en una heladería se necesitaría un backend, base de datos,
autenticación segura y pruebas de carga.

## Referencia normativa

International Organization for Standardization. (2023). *ISO/IEC
25010:2023 Systems and software engineering — Systems and software
Quality Requirements and Evaluation (SQuaRE) — Product quality model*.
https://www.iso.org/standard/78176.html
