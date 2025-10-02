// menu.js

let usuariosRegistrados = [];
let usuarioActual = null;
let sesionActiva = false;
let intentosFallidos = 0;
const MAX_INTENTOS = 3;

function mostrarRecibo(mensaje) {
    const receiptDiv = document.getElementById('receipt');
    receiptDiv.textContent = mensaje;
}

async function cargarUsuarios() {
    try {
        const response = await fetch('usuarios.json');
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const usuariosDesdeJson = await response.json();
        console.log("Usuarios cargados desde JSON:", usuariosDesdeJson);
        return usuariosDesdeJson;
    } catch (error) {
        console.warn("No se pudieron cargar usuarios desde usuarios.json, intentando desde localStorage:", error);
        const usuariosGuardados = localStorage.getItem('usuariosRegistrados');
        if (usuariosGuardados) {
            try {
                const usuariosDesdeLocalStorage = JSON.parse(usuariosGuardados);
                console.log("Usuarios cargados desde localStorage:", usuariosDesdeLocalStorage);
                return usuariosDesdeLocalStorage;
            } catch (e) {
                console.error("Error al parsear usuarios desde localStorage:", e);
            }
        }
        return [
            { usuario: "admin", pin: "1234", saldo: 5000 },
            { usuario: "usuario1", pin: "4321", saldo: 2500 }
        ];
    }
}

function guardarUsuarios() {
    localStorage.setItem('usuariosRegistrados', JSON.stringify(usuariosRegistrados));
}

function showForm(formId) {
    const formContainer = document.getElementById('form-container');
    if (!formContainer) return;

    formContainer.style.display = 'block';

    const forms = ['login-form', 'register-form', 'deposit-form', 'withdraw-form'];
    forms.forEach(id => {
        const form = document.getElementById(id);
        if (form) {
            form.style.display = (id === formId) ? 'block' : 'none';
        }
    });

    mostrarRecibo('');
}

function hideForms() {
    const formContainer = document.getElementById('form-container');
    if (!formContainer) return;

    formContainer.style.display = 'none';

    const forms = ['login-form', 'register-form', 'deposit-form', 'withdraw-form'];
    forms.forEach(id => {
        const form = document.getElementById(id);
        if (form) form.style.display = 'none';
    });

    mostrarRecibo('');

    if (!sesionActiva) {
        document.getElementById('Cajero-actions').innerHTML = `
            <button onclick="showLoginInputs()">Ingresar</button>
            <button onclick="showRegisterInputs()">Registrarse</button>
        `;
    }
}

function showLoginInputs() {
    showForm('login-form');
    document.getElementById('login-username').value = '';
    document.getElementById('login-pin').value = '';
}

function showRegisterInputs() {
    showForm('register-form');
    document.getElementById('register-username').value = '';
    document.getElementById('register-pin').value = '';
    document.getElementById('register-saldo').value = '';
}

function showDepositInputs() {
    showForm('deposit-form');
    document.getElementById('deposit-amount').value = '';
}

function showWithdrawInputs() {
    showForm('withdraw-form');
    document.getElementById('withdraw-amount').value = '';
}

async function performRegister() {
    const nuevoUsername = document.getElementById('register-username').value.trim();
    const nuevoPin = document.getElementById('register-pin').value.trim();
    const saldoInicial = parseFloat(document.getElementById('register-saldo').value);

    if (nuevoUsername === '') {
        await Swal.fire('Error', 'Nombre de usuario no válido.', 'error');
        return;
    }
    if (usuariosRegistrados.some(u => u.usuario === nuevoUsername)) {
        await Swal.fire('Error', 'El nombre de usuario ya existe. Por favor, elija otro.', 'error');
        return;
    }
    if (!/^\d{4}$/.test(nuevoPin)) {
        await Swal.fire('Error', 'PIN no válido. Debe ser de 4 dígitos numéricos.', 'error');
        return;
    }
    if (isNaN(saldoInicial) || saldoInicial < 0) {
        await Swal.fire('Error', 'Saldo inicial no válido.', 'error');
        return;
    }

    const nuevoUsuario = {
        usuario: nuevoUsername,
        pin: nuevoPin,
        saldo: saldoInicial
    };
    usuariosRegistrados.push(nuevoUsuario);
    guardarUsuarios();
    await Swal.fire('Éxito', `Usuario "${nuevoUsername}" registrado exitosamente con saldo inicial de $${saldoInicial.toFixed(2)}.`, 'success');
    hideForms();
}

async function performLogin() {
    if (sesionActiva) {
        await Swal.fire('Atención', 'Ya hay una sesión activa', 'info');
        return;
    }

    const username = document.getElementById('login-username').value.trim();
    const pin = document.getElementById('login-pin').value.trim();

    const usuario = usuariosRegistrados.find(u => u.usuario === username && u.pin === pin);

    if (usuario) {
        usuarioActual = usuario;
        sesionActiva = true;
        intentosFallidos = 0;
        localStorage.setItem('sesionActiva', 'true');
        localStorage.setItem('usuarioActual', JSON.stringify(usuarioActual));
        mostrarRecibo(`Bienvenido, ${usuarioActual.usuario}\nSaldo actual: $${usuarioActual.saldo.toFixed(2)}`);
        mostrarMenuPrincipal();
        hideForms();
    } else {
        intentosFallidos++;
        if (intentosFallidos >= MAX_INTENTOS) {
            await Swal.fire('Error', 'Demasiados intentos fallidos. Acceso bloqueado.', 'error');
            document.getElementById('Cajero-actions').innerHTML = '<p>Cuenta bloqueada. Contacte al servicio al cliente.</p>';
            localStorage.removeItem('sesionActiva');
            localStorage.removeItem('usuarioActual');
            hideForms();
        } else {
            await Swal.fire('Error', `Credenciales incorrectas. Intento ${intentosFallidos} de ${MAX_INTENTOS}.`, 'error');
            document.getElementById('login-pin').value = '';
        }
    }
}

function mostrarMenuPrincipal() {
    document.getElementById('Cajero-actions').innerHTML = `
        <button onclick="consultarSaldo()">Consultar Saldo</button>
        <button onclick="showDepositInputs()">Realizar Depósito</button>
        <button onclick="showWithdrawInputs()">Realizar Retiro</button>
        <button onclick="cerrarSesion()">Cerrar Sesión</button>
    `;
}

function consultarSaldo() {
    mostrarRecibo(`Saldo actual: $${usuarioActual.saldo.toFixed(2)}`);
}

async function performDeposit() {
    const monto = parseFloat(document.getElementById('deposit-amount').value);
    if (isNaN(monto) || monto <= 0) {
        await Swal.fire('Error', 'Monto no válido', 'error');
        return;
    }
    usuarioActual.saldo += monto;
    guardarUsuarios();
    localStorage.setItem('usuarioActual', JSON.stringify(usuarioActual));
    mostrarRecibo(`Depósito exitoso\nMonto depositado: $${monto.toFixed(2)}\nNuevo saldo: $${usuarioActual.saldo.toFixed(2)}`);
    hideForms();
}

async function performWithdraw() {
    const monto = parseFloat(document.getElementById('withdraw-amount').value);
    if (isNaN(monto) || monto <= 0) {
        await Swal.fire('Error', 'Monto no válido', 'error');
        return;
    }
    if (monto > usuarioActual.saldo) {
        await Swal.fire('Error', 'Fondos insuficientes', 'error');
        return;
    }
    usuarioActual.saldo -= monto;
    guardarUsuarios();
    localStorage.setItem('usuarioActual', JSON.stringify(usuarioActual));
    mostrarRecibo(`Retiro exitoso\nMonto retirado: $${monto.toFixed(2)}\nNuevo saldo: $${usuarioActual.saldo.toFixed(2)}`);
    hideForms();
}

async function cerrarSesion() {
    const result = await Swal.fire({
        title: '¿Está seguro que desea cerrar la sesión?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, cerrar sesión',
        cancelButtonText: 'Cancelar'
    });

    if (result.isConfirmed) {
        mostrarRecibo(`Gracias por utilizar nuestros servicios\nNombre: ${usuarioActual.usuario}\nSaldo final: $${usuarioActual.saldo.toFixed(2)}`);
        usuarioActual = null;
        sesionActiva = false;
        localStorage.removeItem('sesionActiva');
        localStorage.removeItem('usuarioActual');
        document.getElementById('Cajero-actions').innerHTML = `
            <button onclick="showLoginInputs()">Ingresar</button>
            <button onclick="showRegisterInputs()">Registrarse</button>
        `;
        hideForms();
    }
}

async function inicializarCajero() {
    usuariosRegistrados = await cargarUsuarios();

    const sesionGuardada = localStorage.getItem('sesionActiva');
    const usuarioGuardado = localStorage.getItem('usuarioActual');

    if (sesionGuardada === 'true' && usuarioGuardado) {
        try {
            usuarioActual = JSON.parse(usuarioGuardado);
            sesionActiva = true;
            mostrarRecibo(`Bienvenido de nuevo, ${usuarioActual.usuario}\nSaldo actual: $${usuarioActual.saldo.toFixed(2)}`);
            mostrarMenuPrincipal();
        } catch (e) {
            console.error("Error al parsear usuario actual desde localStorage:", e);
            localStorage.removeItem('sesionActiva');
            localStorage.removeItem('usuarioActual');
            document.getElementById('Cajero-actions').innerHTML = `
                <button onclick="showLoginInputs()">Ingresar</button>
                <button onclick="showRegisterInputs()">Registrarse</button>
            `;
        }
    } else {
        document.getElementById('Cajero-actions').innerHTML = `
            <button onclick="showLoginInputs()">Ingresar</button>
            <button onclick="showRegisterInputs()">Registrarse</button>
        `;
    }
    hideForms();
}

document.addEventListener('DOMContentLoaded', inicializarCajero);
