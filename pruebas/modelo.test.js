'use strict';

const prueba = require('node:test');
const afirmar = require('node:assert/strict');
const modelo = require('../modelo.js');

const {
  Producto,
  Pedido,
  Usuario,
  Administrador,
  Empleado,
  ServicioAutenticacion,
  RepositorioLocal,
  ServicioCatalogo,
  ServicioPedidos,
  ServicioInventario,
  ServicioReportes,
  ErrorDeValidacion,
  CONFIGURACION
} = modelo;

function crearProducto(datos = {}) {
  return new Producto({
    id: 1,
    nombre: 'Vainilla',
    descripcion: 'Helado de vainilla',
    precio: 4500,
    contenedores: 2,
    ...datos
  });
}

function crearAlmacenamientoFalso() {
  const datos = new Map();
  return {
    getItem: (clave) => datos.get(clave) || null,
    setItem: (clave, valor) => datos.set(clave, valor),
    removeItem: (clave) => datos.delete(clave)
  };
}

function crearServicios() {
  const repositorio = new RepositorioLocal(crearAlmacenamientoFalso());
  const estado = {
    productos: [crearProducto()],
    pedidos: [],
    siguienteComanda: CONFIGURACION.PRIMER_NUMERO_COMANDA
  };
  const catalogo = new ServicioCatalogo(estado, repositorio);
  const pedidos = new ServicioPedidos(estado, repositorio, catalogo);
  const inventario = new ServicioInventario(
    catalogo,
    repositorio,
    estado
  );
  return {
    estado,
    repositorio,
    catalogo,
    pedidos,
    inventario,
    reportes: new ServicioReportes(pedidos)
  };
}

prueba('Producto calcula disponibilidad y kilogramos', () => {
  const producto = crearProducto({ contenedores: 3 });
  afirmar.equal(producto.disponible, true);
  afirmar.equal(producto.kilogramosDisponibles, 30);
});

prueba('Producto rechaza cantidades negativas o decimales', () => {
  const producto = crearProducto();
  afirmar.throws(
    () => producto.actualizarContenedores(-1),
    ErrorDeValidacion
  );
  afirmar.throws(
    () => producto.actualizarContenedores(1.5),
    ErrorDeValidacion
  );
});

prueba('Una modificación inválida no altera el producto', () => {
  const producto = crearProducto();
  afirmar.throws(() => producto.actualizar({
    nombre: 'Vainilla nueva',
    descripcion: 'Descripción válida',
    precio: -10,
    contenedores: 1
  }), ErrorDeValidacion);
  afirmar.equal(producto.nombre, 'Vainilla');
  afirmar.equal(producto.precio, 4500);
});

prueba('Encapsulamiento impide asignar directamente el precio', () => {
  const producto = crearProducto();
  afirmar.throws(() => {
    producto.precio = 1;
  }, TypeError);
  afirmar.equal(producto.precio, 4500);
});

prueba('El pedido calcula el total usando precio y cantidad', () => {
  const pedido = new Pedido({
    numero: 1001,
    cliente: 'Ana',
    elementos: [{
      id: 1,
      nombre: 'Vainilla',
      precio: 4500,
      cantidad: 2
    }],
    estado: 'Recibido',
    fechaCreacion: new Date().toISOString()
  });
  afirmar.equal(pedido.total, 9000);
});

prueba('El pedido avanza por los cuatro estados definidos', () => {
  const servicios = crearServicios();
  const pedido = servicios.pedidos.crearPedido(
    [{ id: 1, cantidad: 1 }],
    'Ana'
  );
  afirmar.equal(pedido.avanzarEstado(), 'En preparación');
  afirmar.equal(pedido.avanzarEstado(), 'Listo para retirar');
  afirmar.equal(pedido.avanzarEstado(), 'Entregado');
  afirmar.equal(pedido.avanzarEstado(), 'Entregado');
});

prueba('El inventario rechaza un campo vacío', () => {
  const servicios = crearServicios();
  afirmar.throws(
    () => servicios.inventario.actualizar(1, ''),
    ErrorDeValidacion
  );
});

prueba('La alerta se activa al superar diez minutos', () => {
  const fecha = new Date('2026-11-30T12:00:00.000Z');
  const pedido = new Pedido({
    numero: 1001,
    cliente: 'Ana',
    elementos: [{
      id: 1,
      nombre: 'Vainilla',
      precio: 4500,
      cantidad: 1
    }],
    estado: 'Recibido',
    fechaCreacion: fecha.toISOString()
  });
  afirmar.equal(pedido.estaDemorado(fecha.getTime() + 9 * 60000), false);
  afirmar.equal(pedido.estaDemorado(fecha.getTime() + 11 * 60000), true);
});

prueba('Veinte pedidos consecutivos reciben números únicos', () => {
  const servicios = crearServicios();
  for (let indice = 0; indice < 20; indice += 1) {
    servicios.pedidos.crearPedido([{ id: 1, cantidad: 1 }]);
  }
  const numeros = servicios.pedidos.listar().map((pedido) => pedido.numero);
  afirmar.equal(new Set(numeros).size, 20);
  afirmar.equal(numeros[19], 1020);
});

prueba('El pedido vacío no puede confirmarse', () => {
  const servicios = crearServicios();
  afirmar.throws(
    () => servicios.pedidos.crearPedido([], 'Ana'),
    /pedido vacío/
  );
});

prueba('El número de comanda es consecutivo', () => {
  const servicios = crearServicios();
  const primero = servicios.pedidos.crearPedido(
    [{ id: 1, cantidad: 1 }]
  );
  const segundo = servicios.pedidos.crearPedido(
    [{ id: 1, cantidad: 2 }]
  );
  afirmar.equal(primero.numero, 1001);
  afirmar.equal(segundo.numero, 1002);
});

prueba('Cero contenedores significa producto no disponible', () => {
  const servicios = crearServicios();
  servicios.inventario.actualizar(1, 0);
  afirmar.equal(servicios.catalogo.buscar(1).disponible, false);
  afirmar.throws(
    () => servicios.pedidos.crearPedido([{ id: 1, cantidad: 1 }]),
    /no está disponible/
  );
});

prueba('El consumo del pedido no descuenta inventario', () => {
  const servicios = crearServicios();
  servicios.pedidos.crearPedido([{ id: 1, cantidad: 8 }]);
  afirmar.equal(servicios.catalogo.buscar(1).contenedores, 2);
});

prueba('Empleado no puede administrar catálogo ni reportes', () => {
  const empleado = new Empleado();
  afirmar.equal(empleado.tienePermiso('gestionar_pedidos'), true);
  afirmar.equal(empleado.tienePermiso('gestionar_catalogo'), false);
  afirmar.equal(empleado.tienePermiso('consultar_reportes'), false);
});

prueba('Administrador puede administrar catálogo y consultar reportes', () => {
  const administrador = new Administrador();
  afirmar.equal(administrador.tienePermiso('gestionar_catalogo'), true);
  afirmar.equal(administrador.tienePermiso('consultar_reportes'), true);
});

prueba('Usuario es abstracta y no se instancia directamente', () => {
  afirmar.throws(() => new Usuario('x', 'y', 'z'), /abstracta/);
});

prueba('Autenticación acepta las credenciales de demostración', () => {
  const servicio = new ServicioAutenticacion();
  afirmar.equal(
    servicio.iniciarSesion('admin', 'admin123').nombreVisible,
    'Administrador'
  );
  afirmar.equal(
    servicio.iniciarSesion('empleado', 'empleado123').nombreVisible,
    'Empleado'
  );
  afirmar.throws(
    () => servicio.iniciarSesion('admin', 'incorrecta'),
    ErrorDeValidacion
  );
});

prueba('El reporte suma ventas y valida el rango de fechas', () => {
  const servicios = crearServicios();
  servicios.pedidos.crearPedido([{ id: 1, cantidad: 2 }], 'Ana');
  const encontrados = servicios.reportes.consultar();
  afirmar.equal(encontrados.length, 1);
  afirmar.equal(servicios.reportes.calcularTotal(encontrados), 9000);
  afirmar.throws(
    () => servicios.reportes.consultar('2026-12-01', '2026-11-01'),
    /fecha inicial/
  );
});

prueba('El repositorio conserva productos y pedidos', () => {
  const almacenamiento = crearAlmacenamientoFalso();
  const repositorio = new RepositorioLocal(almacenamiento);
  const servicios = crearServicios();
  servicios.pedidos.crearPedido([{ id: 1, cantidad: 1 }], 'Ana');
  repositorio.guardar(servicios.estado);
  const recuperado = repositorio.cargar();
  afirmar.equal(recuperado.productos.length, 1);
  afirmar.equal(recuperado.pedidos.length, 1);
  afirmar.equal(recuperado.pedidos[0].total, 4500);
});
