/* Interfaz y coordinacion de los servicios de Dulce Capricho. */
'use strict';

const {
  CONFIGURACION,
  Producto,
  ServicioAutenticacion,
  RepositorioLocal,
  ServicioCatalogo,
  ServicioPedidos,
  ServicioInventario,
  ServicioReportes
} = window.ModeloHeladeria;

const PRODUCTOS_INICIALES = [
  [1, 'Vainilla clásica', 'Helado cremoso de vainilla.', 4500, 2, '🍦'],
  [2, 'Chocolate', 'Chocolate intenso y suave.', 5000, 2, '🍫'],
  [3, 'Fresa', 'Helado frutal de fresa.', 4500, 1, '🍓'],
  [4, 'Arequipe', 'Dulce de leche cremoso.', 5000, 1, '🍮'],
  [5, 'Mango', 'Sabor tropical y refrescante.', 4800, 1, '🥭'],
  [6, 'Topping de galleta', 'Galleta crocante para acompañar.', 1500, 5, '🍪']
].map(([id, nombre, descripcion, precio, contenedores, emoji]) =>
  new Producto({
    id,
    nombre,
    descripcion,
    precio,
    contenedores,
    emoji
  })
);

class AplicacionHeladeria {
  constructor() {
    this.repositorio = new RepositorioLocal();
    this.estado = this.repositorio.cargar() || {
      productos: PRODUCTOS_INICIALES,
      pedidos: [],
      siguienteComanda: CONFIGURACION.PRIMER_NUMERO_COMANDA
    };
    this.servicioCatalogo = new ServicioCatalogo(
      this.estado,
      this.repositorio
    );
    this.servicioPedidos = new ServicioPedidos(
      this.estado,
      this.repositorio,
      this.servicioCatalogo
    );
    this.servicioInventario = new ServicioInventario(
      this.servicioCatalogo,
      this.repositorio,
      this.estado
    );
    this.servicioAutenticacion = new ServicioAutenticacion();
    this.servicioReportes = new ServicioReportes(this.servicioPedidos);
    this.carrito = new Map();
    this.usuarioActual = null;
    this.confirmandoPedido = false;
    this.iniciar();
  }

  iniciar() {
    this.registrarEventos();
    this.renderizarProductos();
    this.renderizarCarrito();
    this.renderizarPedidosPublicos();
    this.renderizarSesion();
    window.setInterval(() => this.actualizarVistaTiempoReal(), 1000);
    window.addEventListener('storage', (evento) => {
      if (evento.key === CONFIGURACION.CLAVE_ALMACENAMIENTO) {
        this.sincronizarDatos();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.actualizarVistaTiempoReal();
    });
  }

  registrarEventos() {
    document.querySelectorAll('.nav-btn').forEach((boton) => {
      boton.addEventListener('click', () => {
        const vista = boton.dataset.view;
        if (vista === 'staff' && !this.usuarioActual) {
          this.mostrarVista('login');
          return;
        }
        if (vista === 'admin' && !this.tieneRol('Administrador')) {
          this.mostrarVista('login');
          return;
        }
        this.mostrarVista(vista);
      });
    });

    document.querySelectorAll('[data-public]').forEach((enlace) => {
      enlace.addEventListener('click', () => this.mostrarVista('menu'));
    });
    this.elemento('go-menu').addEventListener('click', () => {
      this.elemento('catalog-area').scrollIntoView({ behavior: 'smooth' });
    });
    this.elemento('confirm-order').addEventListener(
      'click', () => this.confirmarPedido()
    );
    this.elemento('tracking-form').addEventListener('submit', (evento) => {
      evento.preventDefault();
      const numero = this.elemento('tracking-number').value;
      this.renderizarSeguimiento(this.servicioPedidos.buscar(numero));
    });
    this.elemento('login-form').addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.iniciarSesion();
    });
    this.elemento('logout-btn').addEventListener('click', () => {
      this.usuarioActual = null;
      this.renderizarSesion();
      this.mostrarVista('menu');
      this.mostrarAviso('Sesión cerrada.');
    });
    this.elemento('product-form').addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.guardarProducto();
    });
    this.elemento('cancel-edit').addEventListener(
      'click', () => this.limpiarFormularioProducto()
    );
    this.elemento('report-form').addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.generarReporte();
    });
    this.elemento('download-report').addEventListener(
      'click', () => this.descargarReporte()
    );
    this.elemento('reset-demo').addEventListener('click', () => {
      this.restablecerDemostracion();
    });
  }

  elemento(id) {
    return document.getElementById(id);
  }

  escapar(valor) {
    return String(valor).replace(/[&<>"']/g, (caracter) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[caracter]);
  }

  formatoMoneda(valor) {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0
    }).format(valor);
  }

  mostrarAviso(mensaje) {
    const aviso = this.elemento('toast');
    aviso.textContent = mensaje;
    aviso.classList.add('show');
    window.clearTimeout(this.temporizadorAviso);
    this.temporizadorAviso = window.setTimeout(() => {
      aviso.classList.remove('show');
    }, 2800);
  }

  mostrarMensaje(id, texto, tipo = 'success') {
    const campo = this.elemento(id);
    campo.textContent = texto;
    campo.className = `message ${tipo}`;
  }

  limpiarMensaje(id) {
    const campo = this.elemento(id);
    campo.className = 'message hidden';
    campo.textContent = '';
  }

  tieneRol(rol) {
    return Boolean(this.usuarioActual) &&
      this.usuarioActual.nombreVisible === rol;
  }

  autorizar(accion) {
    if (!this.usuarioActual || !this.usuarioActual.tienePermiso(accion)) {
      this.mostrarAviso('No tienes permisos para realizar esta acción.');
      return false;
    }
    return true;
  }

  mostrarVista(nombre) {
    if (nombre === 'admin' && !this.tieneRol('Administrador')) {
      this.mostrarAviso('Sección exclusiva del administrador.');
      nombre = this.usuarioActual ? 'staff' : 'login';
    }
    if (nombre === 'staff' && !this.tieneRol('Empleado')) {
      this.mostrarAviso('Panel exclusivo del empleado.');
      nombre = this.tieneRol('Administrador') ? 'admin' : 'login';
    }
    document.querySelectorAll('.view').forEach((vista) => {
      vista.classList.toggle('active', vista.id === `view-${nombre}`);
    });
    document.querySelectorAll('.nav-btn').forEach((boton) => {
      boton.classList.toggle('active', boton.dataset.view === nombre);
    });
    if (nombre === 'staff') this.renderizarPanelTrabajadores();
    if (nombre === 'admin') {
      this.renderizarProductosAdministrador();
      this.generarReporte();
    }
  }

  iniciarSesion() {
    this.limpiarMensaje('login-message');
    try {
      this.usuarioActual = this.servicioAutenticacion.iniciarSesion(
        this.elemento('username').value,
        this.elemento('password').value
      );
      this.renderizarSesion();
      this.elemento('login-form').reset();
      const vista = this.tieneRol('Administrador') ? 'admin' : 'staff';
      this.mostrarVista(vista);
      this.mostrarAviso(`Bienvenido, ${this.usuarioActual.nombreVisible}.`);
    } catch (error) {
      this.mostrarMensaje('login-message', error.message, 'error');
    }
  }

  renderizarSesion() {
    const activa = Boolean(this.usuarioActual);
    this.elemento('session-box').classList.toggle('hidden', !activa);
    this.elemento('session-label').textContent = activa
      ? `Sesión: ${this.usuarioActual.nombreVisible}` : '';
    this.elemento('login-nav').classList.toggle('hidden', activa);
    this.elemento('staff-nav').classList.toggle(
      'hidden', !this.tieneRol('Empleado')
    );
    this.elemento('admin-nav').classList.toggle(
      'hidden', !this.tieneRol('Administrador')
    );
  }

  renderizarProductos() {
    const contenedor = this.elemento('product-grid');
    contenedor.innerHTML = this.servicioCatalogo.listar().map((producto) => {
      const disponibilidad = producto.disponible
        ? `<span class="availability available">● Disponible</span>
           <button class="btn btn-primary btn-small"
             data-agregar="${producto.id}">Agregar +</button>`
        : '<span class="availability unavailable">Agotado</span>';
      return `<article class="product-card">
        <div class="product-emoji">${producto.emoji}</div>
        <h3>${this.escapar(producto.nombre)}</h3>
        <p>${this.escapar(producto.descripcion)}</p>
        <div class="product-bottom">
          <span class="price">${this.formatoMoneda(producto.precio)}</span>
          ${disponibilidad}
        </div>
      </article>`;
    }).join('');
    contenedor.querySelectorAll('[data-agregar]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.agregarAlCarrito(Number(boton.dataset.agregar));
      });
    });
  }

  agregarAlCarrito(idProducto) {
    const producto = this.servicioCatalogo.buscar(idProducto);
    if (!producto || !producto.disponible) {
      this.mostrarAviso('Este producto está agotado.');
      return;
    }
    const cantidad = this.carrito.get(idProducto) || 0;
    this.carrito.set(idProducto, cantidad + 1);
    this.renderizarCarrito();
    this.mostrarAviso(`${producto.nombre} agregado.`);
  }

  cambiarCantidadCarrito(idProducto, cambio) {
    const cantidad = (this.carrito.get(idProducto) || 0) + cambio;
    if (cantidad <= 0) this.carrito.delete(idProducto);
    else this.carrito.set(idProducto, cantidad);
    this.renderizarCarrito();
  }

  quitarDelCarrito(idProducto) {
    this.carrito.delete(idProducto);
    this.renderizarCarrito();
  }

  obtenerLineasCarrito() {
    return [...this.carrito.entries()].map(([id, cantidad]) => ({
      id,
      cantidad
    }));
  }

  calcularTotalCarrito() {
    return this.obtenerLineasCarrito().reduce((total, linea) => {
      const producto = this.servicioCatalogo.buscar(linea.id);
      return total + (producto ? producto.precio * linea.cantidad : 0);
    }, 0);
  }

  renderizarCarrito() {
    const lineas = this.obtenerLineasCarrito();
    const cantidadTotal = lineas.reduce(
      (total, linea) => total + linea.cantidad, 0
    );
    this.elemento('cart-count').textContent = cantidadTotal;
    this.elemento('cart-total').textContent = this.formatoMoneda(
      this.calcularTotalCarrito()
    );
    const contenedor = this.elemento('cart-items');
    if (!lineas.length) {
      contenedor.innerHTML =
        '<p class="empty-state">Todavía no agregas productos.</p>';
      return;
    }
    contenedor.innerHTML = lineas.map((linea) => {
      const producto = this.servicioCatalogo.buscar(linea.id);
      if (!producto) return '';
      return `<div class="cart-item">
        <div>
          <div class="cart-item-name">${this.escapar(producto.nombre)}</div>
          <div class="cart-item-sub">
            ${this.formatoMoneda(producto.precio)} c/u</div>
          <div class="quantity-controls">
            <button data-menos="${producto.id}">−</button>
            <b>${linea.cantidad}</b>
            <button data-mas="${producto.id}">+</button>
            <button class="remove-btn" data-quitar="${producto.id}">
              Quitar
            </button>
          </div>
        </div>
        <b>${this.formatoMoneda(producto.precio * linea.cantidad)}</b>
      </div>`;
    }).join('');
    contenedor.querySelectorAll('[data-menos]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.cambiarCantidadCarrito(Number(boton.dataset.menos), -1);
      });
    });
    contenedor.querySelectorAll('[data-mas]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.cambiarCantidadCarrito(Number(boton.dataset.mas), 1);
      });
    });
    contenedor.querySelectorAll('[data-quitar]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.quitarDelCarrito(Number(boton.dataset.quitar));
      });
    });
  }

  confirmarPedido() {
    if (this.confirmandoPedido) return;
    this.limpiarMensaje('checkout-message');
    try {
      const pedido = this.servicioPedidos.crearPedido(
        this.obtenerLineasCarrito(),
        this.elemento('customer-name').value || 'Cliente'
      );
      this.carrito.clear();
      this.renderizarCarrito();
      this.renderizarProductos();
      this.elemento('customer-name').value = '';
      this.mostrarMensaje(
        'checkout-message',
        `¡Pedido confirmado! Tu comanda es #${pedido.numero}. ` +
        'Puedes consultar su estado en Seguimiento.'
      );
      this.elemento('tracking-number').value = pedido.numero;
      this.renderizarSeguimiento(pedido);
      this.renderizarPedidosPublicos();
      if (this.tieneRol('Empleado')) this.renderizarPanelTrabajadores();
      this.mostrarAviso(`Pedido #${pedido.numero} registrado.`);
      this.confirmandoPedido = true;
      window.setTimeout(() => {
        this.confirmandoPedido = false;
      }, 500);
    } catch (error) {
      this.mostrarMensaje('checkout-message', error.message, 'error');
    }
  }

  renderizarSeguimiento(pedido) {
    const contenedor = this.elemento('tracking-result');
    if (!pedido) {
      contenedor.innerHTML =
        '<div class="message error">No encontramos un pedido con ese número.' +
        ' Verifica la comanda.</div>';
      return;
    }
    const estados = CONFIGURACION.ESTADOS_PEDIDO;
    const indice = estados.indexOf(pedido.estado);
    const fecha = new Date(pedido.fechaCreacion);
    const detalle = pedido.elementos.map((elemento) =>
      `${elemento.cantidad} × ${this.escapar(elemento.nombre)}`
    ).join(', ');
    const pasos = estados.map((estado, posicion) => {
      const texto = posicion === 0 ? 'En espera' : estado;
      const clase = posicion <= indice ? 'done' : '';
      return `<div class="status-step ${clase}">${texto}</div>`;
    }).join('');
    contenedor.innerHTML = `<div class="tracking-card">
      <div class="tracking-top">
        <div>
          <span class="eyebrow">NÚMERO DE COMANDA</span>
          <div class="order-number">#${pedido.numero}</div>
          <p class="small muted">${fecha.toLocaleDateString('es-CO')} ·
          ${fecha.toLocaleTimeString('es-CO', {
            hour: '2-digit', minute: '2-digit'
          })}</p>
        </div>
        <span class="status-badge ${indice >= 2 ? 'ready' : ''}">
          ${this.escapar(indice === 0 ? 'En espera' : pedido.estado)}
        </span>
      </div>
      <p><b>Cliente:</b> ${this.escapar(pedido.cliente)}</p>
      <p><b>Detalle:</b> ${detalle}</p>
      <div class="total-row"><span>Total del pedido</span>
        <strong>${this.formatoMoneda(pedido.total)}</strong>
      </div>
      <div class="status-steps">${pasos}</div>
    </div>`;
  }

  renderizarPedidosPublicos() {
    const pedidos = this.servicioPedidos.listar()
      .filter((pedido) => pedido.estado !== 'Entregado')
      .sort((a, b) => a.numero - b.numero);
    this.elemento('public-orders').innerHTML = pedidos.length
      ? pedidos.map((pedido) => {
        const hora = new Date(pedido.fechaCreacion).toLocaleTimeString(
          'es-CO', { hour: '2-digit', minute: '2-digit' }
        );
        const estado = pedido.estado === 'Recibido'
          ? 'En espera' : pedido.estado;
        return `<tr><td class="order-id">#${pedido.numero}</td>
          <td>${hora}</td><td><span class="status-badge">
          ${this.escapar(estado)}</span></td></tr>`;
      }).join('')
      : '<tr><td colspan="3" class="empty-cell">' +
        'No hay pedidos activos.</td></tr>';
  }

  renderizarPanelTrabajadores() {
    if (!this.tieneRol('Empleado')) return;
    this.elemento('reset-demo').classList.add('hidden');
    const pedidos = this.servicioPedidos.listar()
      .sort((a, b) => a.numero - b.numero);
    this.elemento('metric-orders').textContent = pedidos.length;
    this.elemento('metric-preparing').textContent = pedidos.filter(
      (pedido) => pedido.estado === 'En preparación'
    ).length;
    this.elemento('metric-delayed').textContent = pedidos.filter(
      (pedido) => pedido.estaDemorado()
    ).length;
    const cuerpo = this.elemento('orders-table-body');
    cuerpo.innerHTML = pedidos.length ? pedidos.map((pedido) => {
      const fecha = new Date(pedido.fechaCreacion);
      const detalle = pedido.elementos.map((elemento) =>
        `${elemento.cantidad} × ${this.escapar(elemento.nombre)}`
      ).join('<br>');
      const demora = pedido.estaDemorado();
      const alerta = demora
        ? `DEMORA · ${Math.floor(pedido.minutosTranscurridos())} min`
        : 'Sin alerta';
      const finalizado = pedido.estado === 'Entregado';
      const accion = finalizado ? 'Finalizado' : 'Siguiente estado';
      return `<tr>
        <td class="order-id">#${pedido.numero}</td>
        <td>${fecha.toLocaleDateString('es-CO')}
          ${fecha.toLocaleTimeString('es-CO', {
            hour: '2-digit', minute: '2-digit'
          })}</td>
        <td>${this.escapar(pedido.cliente)}</td>
        <td>${detalle}</td>
        <td>${this.formatoMoneda(pedido.total)}</td>
        <td><span class="status-badge">
          ${this.escapar(pedido.estado)}</span></td>
        <td><span class="alert-pill ${demora ? 'delayed' : ''}">
          ${alerta}</span></td>
        <td><button class="btn btn-primary btn-small"
          data-avanzar="${pedido.numero}" ${finalizado ? 'disabled' : ''}>
          ${accion}</button>
          <button class="btn btn-outline btn-small"
          data-imprimir="${pedido.numero}">Imprimir</button></td>
      </tr>`;
    }).join('') : '<tr><td colspan="8" class="empty-cell">' +
      'Todavía no hay pedidos. Crea uno desde el menú.</td></tr>';

    cuerpo.querySelectorAll('[data-avanzar]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.avanzarPedido(Number(boton.dataset.avanzar));
      });
    });
    cuerpo.querySelectorAll('[data-imprimir]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.imprimirComanda(Number(boton.dataset.imprimir));
      });
    });
    this.renderizarInventario();
  }

  avanzarPedido(numero) {
    if (!this.autorizar('gestionar_pedidos')) return;
    try {
      const pedido = this.servicioPedidos.avanzar(numero);
      this.renderizarPanelTrabajadores();
      this.renderizarPedidosPublicos();
      if (Number(this.elemento('tracking-number').value) === numero) {
        this.renderizarSeguimiento(pedido);
      }
      this.mostrarAviso(`Pedido #${numero}: ${pedido.estado}.`);
    } catch (error) {
      this.mostrarAviso(error.message);
    }
  }

  renderizarInventario() {
    const contenedor = this.elemento('inventory-list');
    contenedor.innerHTML = this.servicioCatalogo.listar().map((producto) => {
      const existencia = producto.disponible
        ? `${producto.contenedores} contenedor(es) · ` +
          `${producto.kilogramosDisponibles} kg disponibles`
        : 'Agotado · 0 kg';
      return `<div class="inventory-item">
        <div><div class="inventory-name">
          ${this.escapar(producto.nombre)}</div>
          <div class="inventory-sub">${existencia}</div></div>
        <div class="stock-controls">
          <label class="small" for="stock-${producto.id}">Contenedores</label>
          <input id="stock-${producto.id}" type="number" min="0" step="1"
            value="${producto.contenedores}"
            aria-label="Contenedores de ${this.escapar(producto.nombre)}">
          <button class="btn btn-primary btn-small"
            data-guardar-stock="${producto.id}">Guardar</button>
        </div>
      </div>`;
    }).join('');
    contenedor.querySelectorAll('[data-guardar-stock]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.actualizarInventario(Number(boton.dataset.guardarStock));
      });
    });
  }

  actualizarInventario(idProducto) {
    if (!this.autorizar('gestionar_inventario')) return;
    const campo = this.elemento(`stock-${idProducto}`);
    try {
      const producto = this.servicioInventario.actualizar(
        idProducto,
        campo.value
      );
      this.renderizarInventario();
      this.renderizarProductos();
      if (this.tieneRol('Administrador')) {
        this.renderizarProductosAdministrador();
      }
      this.mostrarAviso(
        `${producto.nombre}: ${producto.contenedores} contenedor(es).`
      );
    } catch (error) {
      this.mostrarAviso(error.message);
      campo.focus();
    }
  }

  imprimirComanda(numero) {
    if (!this.autorizar('imprimir_comanda')) return;
    const pedido = this.servicioPedidos.buscar(numero);
    if (!pedido) return;
    const ventana = window.open('', '_blank', 'width=420,height=650');
    if (!ventana) {
      this.mostrarAviso('Permite las ventanas emergentes para imprimir.');
      return;
    }
    const filas = pedido.elementos.map((elemento) =>
      `<li>${elemento.cantidad} × ${this.escapar(elemento.nombre)}</li>`
    ).join('');
    ventana.document.write(`<html><head><title>Comanda ${numero}</title>
      <style>body{font-family:Arial;padding:22px;color:#49352d}
      h2{text-align:center;color:#80513d}
      .linea{border-top:1px dashed #aaa;margin:14px 0}
      li{margin:8px 0}</style></head><body>
      <h2>Dulce Capricho</h2><p style="text-align:center">
      COMANDA #${numero}</p><div class="linea"></div>
      <p>Fecha: ${new Date(pedido.fechaCreacion)
        .toLocaleDateString('es-CO')}</p>
      <p>Hora: ${new Date(pedido.fechaCreacion)
        .toLocaleTimeString('es-CO')}</p>
      <p>Cliente: ${this.escapar(pedido.cliente)}</p>
      <div class="linea"></div><ul>${filas}</ul>
      <div class="linea"></div>
      <h3>Total: ${this.formatoMoneda(pedido.total)}</h3>
      <p style="text-align:center">¡Gracias por tu compra!</p>
      <script>window.onload=()=>window.print()<\/script></body></html>`);
    ventana.document.close();
  }

  renderizarProductosAdministrador() {
    if (!this.autorizarSilencioso('gestionar_catalogo')) return;
    const cuerpo = this.elemento('admin-products');
    cuerpo.innerHTML = this.servicioCatalogo.listar().map((producto) =>
      `<tr><td><b>${this.escapar(producto.nombre)}</b></td>
      <td>${this.escapar(producto.descripcion)}</td>
      <td>${this.formatoMoneda(producto.precio)}</td>
      <td>${producto.contenedores}</td><td>
      <button class="btn btn-outline btn-small" data-editar="${producto.id}">
        Editar</button>
      <button class="btn btn-light btn-small" data-eliminar="${producto.id}">
        Eliminar</button></td></tr>`
    ).join('');
    cuerpo.querySelectorAll('[data-editar]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.editarProducto(Number(boton.dataset.editar));
      });
    });
    cuerpo.querySelectorAll('[data-eliminar]').forEach((boton) => {
      boton.addEventListener('click', () => {
        this.eliminarProducto(Number(boton.dataset.eliminar));
      });
    });
  }

  autorizarSilencioso(accion) {
    return Boolean(
      this.usuarioActual && this.usuarioActual.tienePermiso(accion)
    );
  }

  editarProducto(idProducto) {
    if (!this.autorizar('gestionar_catalogo')) return;
    const producto = this.servicioCatalogo.buscar(idProducto);
    if (!producto) return;
    this.elemento('edit-product-id').value = producto.id;
    this.elemento('product-name').value = producto.nombre;
    this.elemento('product-description').value = producto.descripcion;
    this.elemento('product-price').value = producto.precio;
    this.elemento('product-containers').value = producto.contenedores;
    this.elemento('product-form-title').textContent = 'Modificar producto';
    this.elemento('cancel-edit').classList.remove('hidden');
    this.elemento('product-name').focus();
  }

  limpiarFormularioProducto() {
    this.elemento('product-form').reset();
    this.elemento('edit-product-id').value = '';
    this.elemento('product-form-title').textContent =
      'Registrar nuevo producto';
    this.elemento('cancel-edit').classList.add('hidden');
  }

  guardarProducto() {
    if (!this.autorizar('gestionar_catalogo')) return;
    this.limpiarMensaje('product-message');
    const id = Number(this.elemento('edit-product-id').value);
    const datos = {
      nombre: this.elemento('product-name').value.trim(),
      descripcion: this.elemento('product-description').value.trim(),
      precio: Number(this.elemento('product-price').value),
      contenedores: Number(this.elemento('product-containers').value)
    };
    try {
      if (id) this.servicioCatalogo.modificar(id, datos);
      else this.servicioCatalogo.registrar(datos);
      this.mostrarMensaje(
        'product-message',
        id ? 'Producto actualizado correctamente.' : 'Producto registrado.'
      );
      this.limpiarFormularioProducto();
      this.renderizarProductosAdministrador();
      this.renderizarProductos();
      this.renderizarInventario();
    } catch (error) {
      this.mostrarMensaje('product-message', error.message, 'error');
    }
  }

  eliminarProducto(idProducto) {
    if (!this.autorizar('gestionar_catalogo')) return;
    const producto = this.servicioCatalogo.buscar(idProducto);
    if (!producto) return;
    if (!window.confirm(`¿Eliminar ${producto.nombre} del catálogo?`)) return;
    try {
      this.servicioCatalogo.eliminar(idProducto);
      this.renderizarProductosAdministrador();
      this.renderizarProductos();
      this.renderizarInventario();
      this.mostrarAviso('Producto eliminado.');
    } catch (error) {
      this.mostrarAviso(error.message);
    }
  }

  generarReporte() {
    if (!this.autorizarSilencioso('consultar_reportes')) return;
    const inicio = this.elemento('report-start').value;
    const fin = this.elemento('report-end').value;
    try {
      const pedidos = this.servicioReportes.consultar(inicio, fin);
      this.elemento('report-count').textContent = pedidos.length;
      this.elemento('report-total').textContent = this.formatoMoneda(
        this.servicioReportes.calcularTotal(pedidos)
      );
      this.elemento('report-orders').innerHTML = pedidos.length
        ? pedidos.map((pedido) => {
          const fecha = new Date(pedido.fechaCreacion);
          const detalle = pedido.elementos.map((elemento) =>
            `${elemento.cantidad} × ${this.escapar(elemento.nombre)}`
          ).join('<br>');
          return `<tr><td class="order-id">#${pedido.numero}</td>
            <td>${fecha.toLocaleString('es-CO')}</td>
            <td>${this.escapar(pedido.cliente)}</td><td>${detalle}</td>
            <td>${this.escapar(pedido.estado)}</td>
            <td>${this.formatoMoneda(pedido.total)}</td></tr>`;
        }).join('')
        : '<tr><td colspan="6" class="empty-cell">No hay pedidos ' +
          'registrados en el periodo seleccionado.</td></tr>';
      this.mostrarMensaje(
        'report-message',
        `Reporte generado: ${pedidos.length} pedido(s).`
      );
    } catch (error) {
      this.mostrarMensaje('report-message', error.message, 'error');
      this.elemento('report-orders').innerHTML =
        '<tr><td colspan="6" class="empty-cell">Corrige el rango de fechas.' +
        '</td></tr>';
    }
  }

  descargarReporte() {
    if (!this.autorizar('consultar_reportes')) return;
    const pedidos = this.servicioReportes.consultar(
      this.elemento('report-start').value,
      this.elemento('report-end').value
    );
    if (!pedidos.length) {
      this.mostrarAviso('No hay pedidos para exportar en ese periodo.');
      return;
    }
    const filas = pedidos.map((pedido) => [
      pedido.numero,
      new Date(pedido.fechaCreacion).toLocaleString('es-CO'),
      pedido.cliente,
      pedido.elementos.map((e) => `${e.cantidad} x ${e.nombre}`).join('; '),
      pedido.estado,
      pedido.total
    ]);
    const escaparCSV = (valor) =>
      `"${String(valor).replace(/"/g, '""')}"`;
    const contenido = [
      ['Comanda', 'Fecha', 'Cliente', 'Detalle', 'Estado', 'Total COP'],
      ...filas
    ].map((fila) => fila.map(escaparCSV).join(',')).join('\n');
    const archivo = new Blob(['\ufeff' + contenido], {
      type: 'text/csv;charset=utf-8;'
    });
    const direccion = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = direccion;
    enlace.download = 'reporte_ventas_dulce_capricho.csv';
    enlace.click();
    URL.revokeObjectURL(direccion);
  }

  restablecerDemostracion() {
    if (!this.autorizar('gestionar_catalogo')) return;
    const confirmar = window.confirm(
      '¿Restablecer productos y borrar todos los pedidos de demostración?'
    );
    if (!confirmar) return;
    this.estado.productos = PRODUCTOS_INICIALES.map((producto) =>
      Producto.desdeDatos(producto.obtenerDatos())
    );
    this.estado.pedidos = [];
    this.estado.siguienteComanda = CONFIGURACION.PRIMER_NUMERO_COMANDA;
    this.carrito.clear();
    this.repositorio.guardar(this.estado);
    this.renderizarCarrito();
    this.renderizarProductos();
    this.renderizarProductosAdministrador();
    this.renderizarPanelTrabajadores();
    this.renderizarPedidosPublicos();
    this.mostrarAviso('Datos de demostración restablecidos.');
  }

  actualizarVistaTiempoReal() {
    if (this.tieneRol('Empleado') &&
        this.elemento('view-staff').classList.contains('active')) {
      this.renderizarPanelTrabajadores();
    }
    this.renderizarPedidosPublicos();
    const numero = Number(this.elemento('tracking-number').value);
    if (numero) {
      const pedido = this.servicioPedidos.buscar(numero);
      if (pedido) this.renderizarSeguimiento(pedido);
    }
  }

  sincronizarDatos() {
    const datos = this.repositorio.cargar();
    if (!datos) return;
    this.estado.productos = datos.productos;
    this.estado.pedidos = datos.pedidos;
    this.estado.siguienteComanda = datos.siguienteComanda;
    this.renderizarProductos();
    this.renderizarCarrito();
    this.renderizarPedidosPublicos();
    if (this.tieneRol('Empleado')) this.renderizarPanelTrabajadores();
    if (this.tieneRol('Administrador')) {
      this.renderizarProductosAdministrador();
      this.generarReporte();
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.aplicacionDulceCapricho = new AplicacionHeladeria();
});
