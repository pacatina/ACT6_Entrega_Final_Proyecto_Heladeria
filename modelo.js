/* Modelo de dominio de Dulce Capricho. JavaScript orientado a objetos. */
(function () {
'use strict';

const CONFIGURACION = Object.freeze({
  CLAVE_ALMACENAMIENTO: 'dulce_capricho_hu19_v3',
  PESO_CONTENEDOR_KG: 10,
  UMBRAL_DEMORA_MINUTOS: 10,
  PRIMER_NUMERO_COMANDA: 1001,
  ESTADOS_PEDIDO: Object.freeze([
    'Recibido',
    'En preparación',
    'Listo para retirar',
    'Entregado'
  ])
});

class ErrorDeValidacion extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorDeValidacion';
  }
}

class Producto {
  #id;
  #nombre;
  #descripcion;
  #precio;
  #contenedores;
  #emoji;

  constructor(datos) {
    this.#id = Number(datos.id);
    this.#nombre = String(datos.nombre || '').trim();
    this.#descripcion = String(datos.descripcion || '').trim();
    this.#precio = Number(datos.precio);
    this.#contenedores = Number(datos.contenedores);
    this.#emoji = datos.emoji || '🍨';
    this.validar();
  }

  validar() {
    if (!Number.isInteger(this.#id) || this.#id <= 0) {
      throw new ErrorDeValidacion('El identificador debe ser positivo.');
    }
    if (!this.#nombre || this.#nombre.length > 60) {
      throw new ErrorDeValidacion('El nombre es obligatorio (máx. 60).');
    }
    if (!this.#descripcion || this.#descripcion.length > 140) {
      throw new ErrorDeValidacion('La descripción es obligatoria.');
    }
    if (!Number.isInteger(this.#precio) || this.#precio <= 0) {
      throw new ErrorDeValidacion('El precio debe ser un entero positivo.');
    }
    if (!Number.isInteger(this.#contenedores) || this.#contenedores < 0) {
      throw new ErrorDeValidacion('Los contenedores deben ser enteros >= 0.');
    }
  }

  get id() { return this.#id; }
  get nombre() { return this.#nombre; }
  get descripcion() { return this.#descripcion; }
  get precio() { return this.#precio; }
  get contenedores() { return this.#contenedores; }
  get emoji() { return this.#emoji; }
  get disponible() { return this.#contenedores > 0; }
  get kilogramosDisponibles() {
    return this.#contenedores * CONFIGURACION.PESO_CONTENEDOR_KG;
  }

  actualizar(datos) {
    const productoValidado = new Producto({
      ...datos,
      id: this.#id,
      emoji: this.#emoji
    });
    this.#nombre = productoValidado.#nombre;
    this.#descripcion = productoValidado.#descripcion;
    this.#precio = productoValidado.#precio;
    this.#contenedores = productoValidado.#contenedores;
  }

  actualizarContenedores(cantidad) {
    const valor = Number(cantidad);
    if (String(cantidad).trim() === '' ||
        !Number.isInteger(valor) || valor < 0) {
      throw new ErrorDeValidacion(
        'La cantidad debe ser un número entero igual o mayor que cero.'
      );
    }
    this.#contenedores = valor;
  }

  obtenerDatos() {
    return {
      id: this.#id,
      nombre: this.#nombre,
      descripcion: this.#descripcion,
      precio: this.#precio,
      contenedores: this.#contenedores,
      emoji: this.#emoji
    };
  }

  static desdeDatos(datos) {
    return new Producto({
      id: datos.id,
      nombre: datos.nombre ?? datos.name,
      descripcion: datos.descripcion ?? datos.description,
      precio: datos.precio ?? datos.price,
      contenedores: datos.contenedores ?? datos.containers,
      emoji: datos.emoji
    });
  }
}

class ElementoPedido {
  constructor(producto, cantidad) {
    if (!(producto instanceof Producto)) {
      throw new ErrorDeValidacion('El elemento necesita un producto válido.');
    }
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      throw new ErrorDeValidacion('La cantidad debe ser mayor que cero.');
    }
    this.idProducto = producto.id;
    this.nombre = producto.nombre;
    this.precioUnitario = producto.precio;
    this.cantidad = cantidad;
    Object.freeze(this);
  }

  get subtotal() {
    return this.precioUnitario * this.cantidad;
  }

  obtenerDatos() {
    return {
      id: this.idProducto,
      name: this.nombre,
      price: this.precioUnitario,
      qty: this.cantidad
    };
  }
}

class Pedido {
  #numero;
  #cliente;
  #elementos;
  #estado;
  #fechaCreacion;
  #fechaActualizacion;

  constructor(datos) {
    this.#numero = Number(datos.numero);
    this.#cliente = String(datos.cliente || 'Cliente');
    this.#elementos = datos.elementos.map((elemento) => ({
      id: Number(elemento.id),
      nombre: String(elemento.nombre ?? elemento.name),
      precio: Number(elemento.precio ?? elemento.price),
      cantidad: Number(elemento.cantidad ?? elemento.qty)
    }));
    this.#estado = datos.estado || datos.status || 'Recibido';
    this.#fechaCreacion = datos.fechaCreacion || datos.createdAt;
    this.#fechaActualizacion = datos.fechaActualizacion ||
      datos.updatedAt || this.#fechaCreacion;
    this.validar();
  }

  validar() {
    if (!Number.isInteger(this.#numero) || this.#numero <= 0) {
      throw new ErrorDeValidacion('Número de comanda inválido.');
    }
    if (!this.#elementos.length) {
      throw new ErrorDeValidacion('El pedido debe tener productos.');
    }
    if (!CONFIGURACION.ESTADOS_PEDIDO.includes(this.#estado)) {
      throw new ErrorDeValidacion('El estado del pedido no es válido.');
    }
    const elementosValidos = this.#elementos.every((elemento) =>
      Number.isInteger(elemento.id) && elemento.id > 0 &&
      elemento.nombre.length > 0 &&
      Number.isInteger(elemento.precio) && elemento.precio > 0 &&
      Number.isInteger(elemento.cantidad) && elemento.cantidad > 0
    );
    if (!elementosValidos) {
      throw new ErrorDeValidacion('Hay productos inválidos en el pedido.');
    }
  }

  get numero() { return this.#numero; }
  get cliente() { return this.#cliente; }
  get elementos() { return this.#elementos.map((e) => ({ ...e })); }
  get estado() { return this.#estado; }
  get fechaCreacion() { return this.#fechaCreacion; }
  get fechaActualizacion() { return this.#fechaActualizacion; }
  get total() {
    return this.#elementos.reduce(
      (acumulado, elemento) =>
        acumulado + elemento.precio * elemento.cantidad, 0
    );
  }

  avanzarEstado() {
    const indice = CONFIGURACION.ESTADOS_PEDIDO.indexOf(this.#estado);
    if (indice >= CONFIGURACION.ESTADOS_PEDIDO.length - 1) {
      return this.#estado;
    }
    this.#estado = CONFIGURACION.ESTADOS_PEDIDO[indice + 1];
    this.#fechaActualizacion = new Date().toISOString();
    return this.#estado;
  }

  estaDemorado(ahora = Date.now()) {
    const minutos = (ahora - Date.parse(this.#fechaCreacion)) / 60000;
    return minutos > CONFIGURACION.UMBRAL_DEMORA_MINUTOS &&
      !['Listo para retirar', 'Entregado'].includes(this.#estado);
  }

  minutosTranscurridos(ahora = Date.now()) {
    return Math.max(0, (ahora - Date.parse(this.#fechaCreacion)) / 60000);
  }

  obtenerDatos() {
    return {
      number: this.#numero,
      customer: this.#cliente,
      items: this.#elementos.map((e) => ({
        id: e.id,
        name: e.nombre,
        price: e.precio,
        qty: e.cantidad
      })),
      total: this.total,
      status: this.#estado,
      createdAt: this.#fechaCreacion,
      updatedAt: this.#fechaActualizacion
    };
  }

  static desdeDatos(datos) {
    return new Pedido({
      numero: datos.number,
      cliente: datos.customer,
      elementos: datos.items,
      estado: datos.status,
      fechaCreacion: datos.createdAt,
      fechaActualizacion: datos.updatedAt
    });
  }
}

/* Abstracción y herencia: Usuario define el contrato común. */
class Usuario {
  constructor(nombreUsuario, clave, nombreVisible) {
    if (new.target === Usuario) {
      throw new Error('Usuario es una clase abstracta.');
    }
    this.nombreUsuario = nombreUsuario;
    this.clave = clave;
    this.nombreVisible = nombreVisible;
  }

  tienePermiso(_accion) {
    throw new Error('El método tienePermiso debe implementarse.');
  }
}

class Administrador extends Usuario {
  constructor() {
    super('admin', 'admin123', 'Administrador');
  }

  tienePermiso(accion) {
    return [
      'gestionar_catalogo',
      'consultar_reportes',
      'gestionar_pedidos',
      'gestionar_inventario'
    ].includes(accion);
  }
}

class Empleado extends Usuario {
  constructor() {
    super('empleado', 'empleado123', 'Empleado');
  }

  tienePermiso(accion) {
    return [
      'gestionar_pedidos',
      'gestionar_inventario',
      'imprimir_comanda'
    ].includes(accion);
  }
}

/* Polimorfismo: ambos usuarios responden a tienePermiso(). */
class ServicioAutenticacion {
  constructor(usuarios = [new Administrador(), new Empleado()]) {
    this.usuarios = usuarios;
  }

  iniciarSesion(nombreUsuario, clave) {
    const usuario = this.usuarios.find((elemento) =>
      elemento.nombreUsuario === nombreUsuario.trim().toLowerCase() &&
      elemento.clave === clave
    );
    if (!usuario) {
      throw new ErrorDeValidacion('Usuario o contraseña incorrectos.');
    }
    return usuario;
  }
}

class Repositorio {
  cargar() {
    throw new Error('Debe implementarse cargar().');
  }

  guardar(_estado) {
    throw new Error('Debe implementarse guardar().');
  }
}

class RepositorioLocal extends Repositorio {
  constructor(almacenamiento = globalThis.localStorage) {
    super();
    this.almacenamiento = almacenamiento;
    this.clave = CONFIGURACION.CLAVE_ALMACENAMIENTO;
  }

  cargar() {
    try {
      const texto = this.almacenamiento?.getItem(this.clave);
      if (!texto) return null;
      const datos = JSON.parse(texto);
      if (!Array.isArray(datos.products) || !Array.isArray(datos.orders)) {
        return null;
      }
      return {
        productos: datos.products.map(Producto.desdeDatos),
        pedidos: datos.orders.map(Pedido.desdeDatos),
        siguienteComanda: Number(datos.nextOrder) ||
          CONFIGURACION.PRIMER_NUMERO_COMANDA
      };
    } catch (_error) {
      return null;
    }
  }

  guardar(estado) {
    const datos = {
      products: estado.productos.map((producto) => ({
        id: producto.id,
        name: producto.nombre,
        description: producto.descripcion,
        price: producto.precio,
        emoji: producto.emoji,
        containers: producto.contenedores
      })),
      orders: estado.pedidos.map((pedido) => pedido.obtenerDatos()),
      nextOrder: estado.siguienteComanda
    };
    this.almacenamiento?.setItem(this.clave, JSON.stringify(datos));
  }
}

class ServicioCatalogo {
  constructor(estado, repositorio) {
    this.estado = estado;
    this.repositorio = repositorio;
  }

  listar() {
    return [...this.estado.productos];
  }

  buscar(id) {
    return this.estado.productos.find((p) => p.id === Number(id));
  }

  registrar(datos) {
    const nombre = String(datos.nombre).trim().toLowerCase();
    if (this.estado.productos.some((p) => p.nombre.toLowerCase() === nombre)) {
      throw new ErrorDeValidacion('Ya existe un producto con ese nombre.');
    }
    const nuevoId = Math.max(0, ...this.estado.productos.map((p) => p.id)) + 1;
    const producto = new Producto({ ...datos, id: nuevoId });
    this.estado.productos.push(producto);
    this.repositorio.guardar(this.estado);
    return producto;
  }

  modificar(id, datos) {
    const producto = this.buscar(id);
    if (!producto) throw new ErrorDeValidacion('Producto no encontrado.');
    const nombre = datos.nombre.trim().toLowerCase();
    const duplicado = this.estado.productos.some((p) =>
      p.id !== producto.id && p.nombre.toLowerCase() === nombre
    );
    if (duplicado) {
      throw new ErrorDeValidacion('El nombre ya está registrado.');
    }
    producto.actualizar(datos);
    this.repositorio.guardar(this.estado);
    return producto;
  }

  eliminar(id) {
    const producto = this.buscar(id);
    if (!producto) throw new ErrorDeValidacion('Producto no encontrado.');
    const usado = this.estado.pedidos.some((pedido) =>
      pedido.elementos.some((elemento) => elemento.id === producto.id)
    );
    if (usado) {
      throw new ErrorDeValidacion(
        'No se puede eliminar: aparece en pedidos registrados.'
      );
    }
    this.estado.productos = this.estado.productos.filter(
      (p) => p.id !== producto.id
    );
    this.repositorio.guardar(this.estado);
  }
}

class ServicioPedidos {
  constructor(estado, repositorio, servicioCatalogo) {
    this.estado = estado;
    this.repositorio = repositorio;
    this.servicioCatalogo = servicioCatalogo;
  }

  crearPedido(carrito, nombreCliente = 'Cliente') {
    if (!carrito.length) {
      throw new ErrorDeValidacion('No puedes confirmar un pedido vacío.');
    }
    const elementos = carrito.map((linea) => {
      const producto = this.servicioCatalogo.buscar(linea.id);
      if (!producto || !producto.disponible) {
        throw new ErrorDeValidacion('Un producto ya no está disponible.');
      }
      return new ElementoPedido(producto, linea.cantidad);
    });
    const fecha = new Date().toISOString();
    const pedido = new Pedido({
      numero: this.estado.siguienteComanda++,
      cliente: nombreCliente.trim() || 'Cliente',
      elementos: elementos.map((e) => ({
        id: e.idProducto,
        nombre: e.nombre,
        precio: e.precioUnitario,
        cantidad: e.cantidad
      })),
      estado: CONFIGURACION.ESTADOS_PEDIDO[0],
      fechaCreacion: fecha,
      fechaActualizacion: fecha
    });
    this.estado.pedidos.push(pedido);
    this.repositorio.guardar(this.estado);
    return pedido;
  }

  buscar(numero) {
    return this.estado.pedidos.find((p) => p.numero === Number(numero));
  }

  listar() {
    return [...this.estado.pedidos];
  }

  avanzar(numero) {
    const pedido = this.buscar(numero);
    if (!pedido) throw new ErrorDeValidacion('Pedido no encontrado.');
    pedido.avanzarEstado();
    this.repositorio.guardar(this.estado);
    return pedido;
  }
}

class ServicioInventario {
  constructor(servicioCatalogo, repositorio, estado) {
    this.servicioCatalogo = servicioCatalogo;
    this.repositorio = repositorio;
    this.estado = estado;
  }

  actualizar(idProducto, cantidadContenedores) {
    const producto = this.servicioCatalogo.buscar(idProducto);
    if (!producto) throw new ErrorDeValidacion('Producto no encontrado.');
    producto.actualizarContenedores(cantidadContenedores);
    this.repositorio.guardar(this.estado);
    return producto;
  }
}

class ServicioReportes {
  constructor(servicioPedidos) {
    this.servicioPedidos = servicioPedidos;
  }

  consultar(fechaInicial = '', fechaFinal = '') {
    if (fechaInicial && fechaFinal && fechaInicial > fechaFinal) {
      throw new ErrorDeValidacion(
        'La fecha inicial no puede ser posterior a la fecha final.'
      );
    }
    return this.servicioPedidos.listar().filter((pedido) => {
      const fecha = new Date(pedido.fechaCreacion);
      const fechaLocal = [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, '0'),
        String(fecha.getDate()).padStart(2, '0')
      ].join('-');
      return (!fechaInicial || fechaLocal >= fechaInicial) &&
        (!fechaFinal || fechaLocal <= fechaFinal);
    }).sort((a, b) =>
      Date.parse(a.fechaCreacion) - Date.parse(b.fechaCreacion)
    );
  }

  calcularTotal(pedidos) {
    return pedidos.reduce((suma, pedido) => suma + pedido.total, 0);
  }
}

const ModeloHeladeria = {
  CONFIGURACION,
  ErrorDeValidacion,
  Producto,
  ElementoPedido,
  Pedido,
  Usuario,
  Administrador,
  Empleado,
  ServicioAutenticacion,
  Repositorio,
  RepositorioLocal,
  ServicioCatalogo,
  ServicioPedidos,
  ServicioInventario,
  ServicioReportes
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModeloHeladeria;
}
if (typeof window !== 'undefined') {
  window.ModeloHeladeria = ModeloHeladeria;
}

})();