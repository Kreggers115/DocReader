// Conexion con supabase
const SUPABASE_URL = "https://kslmecdsmgvlsxdwshou.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtzbG1lY2RzbWd2bHN4ZHdzaG91Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0NTMwMjksImV4cCI6MjExMTAyOTAyOX0.MLXSqpfOPO39aKdwUY4jjrT0kkwlUP_qTIChuRtF2xA";

const supabaseClient = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("URL:", SUPABASE_URL);
console.log("Clave configurada:", SUPABASE_KEY ? "Sí" : "No");
console.log("Cliente Supabase:", supabaseClient);

// Nombre de la tabla y del almacenamiento
const TABLA = "jose_guadalupe_cuautle_velazquez";
const BUCKET = "documentos";

let usuarioActual = null;
let documentos = [];
let carpetaActual = "";

// Elementos del HTML
const login = document.getElementById("login");
const aplicacion = document.getElementById("aplicacion");

const formLogin = document.getElementById("formLogin");
const formDocumento = document.getElementById("formDocumento");

const tablaDocumentos = document.getElementById("tablaDocumentos");
const buscador = document.getElementById("buscador");

const modalDocumento = new bootstrap.Modal(
    document.getElementById("modalDocumento")
);

// Mostrar y ocultar pantallas
function mostrarAplicacion() {
    login.classList.add("d-none");
    aplicacion.classList.remove("d-none");
}

function mostrarLogin() {
    aplicacion.classList.add("d-none");
    login.classList.remove("d-none");
}

// Iniciar sesion
formLogin.addEventListener("submit", async function(e) {
    e.preventDefault();

    const correo = document.getElementById("correo").value;
    const password = document.getElementById("password").value;

    try {
        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email: correo,
                password: password
            });

        if (error) throw error;

        usuarioActual = data.user;

        mostrarAplicacion();
        await mostrarDocumentos();

        alert("¡Bienvenido a Archivos Digitales!");

    } catch (error) {
        alert("Error al iniciar sesión: " + error.message);
    }
});

// Verificar sesion existente
async function verificarSesion() {

    try {
        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) throw error;

        if (data.session) {
            usuarioActual = data.session.user;
            mostrarAplicacion();
            await mostrarDocumentos();
        } else {
            mostrarLogin();
        }

    } catch (error) {
        console.error("Error al verificar sesión:", error);
        mostrarLogin();
    }
}

// Detectar cambios en la sesión
supabaseClient.auth.onAuthStateChange((evento, session) => {

    if (evento === "SIGNED_OUT") {
        usuarioActual = null;
        documentos = [];
        mostrarLogin();
    }

});

// Cerrar sesion
document.getElementById("btnCerrarSesion")
    .addEventListener("click", async function() {

        try {
            const { error } = await supabaseClient.auth.signOut();

            if (error) throw error;

            mostrarLogin();

        } catch (error) {
            alert("Error al cerrar sesión: " + error.message);
        }
    });

async function comprobarUsuario() {
    const { data, error } = await supabaseClient.auth.getUser();

    if (error) {
        console.log("Error de usuario:", error);
        return;
    }

    console.log("Usuario autenticado:", data.user);
}
comprobarUsuario();

// Mostrar formulario de registro
document.getElementById("btnMostrarRegistro")
    .addEventListener("click", function() {

        login.classList.add("d-none");
        document.getElementById("registro").classList.remove("d-none");

    });

// Volver al inicio de sesion
document.getElementById("btnVolverLogin")
    .addEventListener("click", function() {

        document.getElementById("registro").classList.add("d-none");
        login.classList.remove("d-none");

    });


// Registrar nuevo usuario
document.getElementById("formRegistro")
    .addEventListener("submit", async function(e) {

        e.preventDefault();

        const nombre = document.getElementById("nombreUsuario").value.trim();
        const correo = document.getElementById("correoRegistro").value.trim();
        const password = document.getElementById("passwordRegistro").value;
        const confirmar = document.getElementById("confirmarPassword").value;

        try {

            if (password !== confirmar) {
                alert("Las contraseñas no coinciden.");
                return;
            }

            const { data, error } = await supabaseClient.auth.signUp({

                email: correo,
                password: password,

                options: {
                    data: {
                        nombre_completo: nombre
                    }
                }

            });

            if (error) throw error;

            alert("Registro realizado. Revisa tu correo para confirmar tu cuenta.");

            document.getElementById("formRegistro").reset();

            document.getElementById("registro").classList.add("d-none");
            login.classList.remove("d-none");

        } catch (error) {

            alert("Error al registrar usuario: " + error.message);

        }

    });

// Guardar documentos
formDocumento.addEventListener("submit", async function(e) {

    e.preventDefault();

    if (!usuarioActual) {
        alert("Debes iniciar sesión primero.");
        return;
    }

    const id = document.getElementById("idDocumento").value;
    const nombre = document.getElementById("nombreDocumento").value.trim();
    const tipo = document.getElementById("tipoDocumento").value;
    const carpeta = document.getElementById("carpetaDocumento").value;
    const archivo = document.getElementById("archivoDocumento").files[0];

    let nuevaRuta = null;

    try {

        if (!nombre || !tipo || !carpeta) {
            alert("Completa todos los campos.");
            return;
        }

        if (!id && !archivo) {
            alert("Selecciona un archivo.");
            return;
        }

        // Subir archivos al storage
        if (archivo) {

            const nombreSeguro = archivo.name.replace(
                /[^a-zA-Z0-9._-]/g, "_"
            );

            nuevaRuta = usuarioActual.id + "/" +
                Date.now() + "_" + nombreSeguro;

            const { error: errorArchivo } =
                await supabaseClient.storage
                    .from(BUCKET)
                    .upload(nuevaRuta, archivo);

            if (errorArchivo) throw errorArchivo;
        }

        // Datos del documento
        const datos = {
            nombre: nombre,
            tipo: tipo,
            carpeta: carpeta
        };

        if (nuevaRuta) {
            datos.archivo_path = nuevaRuta;
        }

        // Editar documento
        if (id) {

            const anterior = documentos.find(
                doc => doc.id === id
            );

            const { error } = await supabaseClient
                .from(TABLA)
                .update(datos)
                .eq("id", id)
                .eq("user_id", usuarioActual.id);

            if (error) throw error;

            // Eliminar archivo anterior si se reemplazó
            if (nuevaRuta && anterior) {
                await supabaseClient.storage
                    .from(BUCKET)
                    .remove([anterior.archivo_path]);
            }

            alert("Documento actualizado correctamente.");

        } else {

            // Registro documento
            datos.user_id = usuarioActual.id;

            const { error } = await supabaseClient
                .from(TABLA)
                .insert([datos]);

            if (error) throw error;

            alert("Documento guardado correctamente.");
        }

        formDocumento.reset();
        document.getElementById("idDocumento").value = "";
        document.getElementById("archivoDocumento").required = true;

        modalDocumento.hide();

        await mostrarDocumentos();

    } catch (error) {

        // Eliminar archivo si falló el registro
        if (nuevaRuta) {
            await supabaseClient.storage
                .from(BUCKET)
                .remove([nuevaRuta]);
        }

        alert("Error al guardar documento: " + error.message);
    }

});

// Mostrar documentos
async function mostrarDocumentos() {

    if (!usuarioActual) {
        console.log("No existe un usuario activo.");
        return;
    }

    try {

        console.log("Usuario:", usuarioActual.id);
        console.log("Tabla:", TABLA);

        const { data, error } = await supabaseClient
            .from(TABLA)
            .select("*")
            .eq("user_id", usuarioActual.id)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error completo:", error);
            console.log("Mensaje:", error.message);
            console.log("Código:", error.code);
            console.log("Detalles:", error.details);
            console.log("Sugerencia:", error.hint);
            throw error;
        }

        documentos = data;

        console.log("Documentos encontrados:", data);

        filtrarDocumentos();

    } catch (error) {
        console.error("Error al consultar documentos:", error);
        alert("No se pudieron cargar los documentos: " + error.message);
    }
}

// Filtrar y buscar documentos
function filtrarDocumentos() {

    const busqueda = buscador.value.toLowerCase();

    const resultado = documentos.filter(doc => {

        const coincideNombre =
            doc.nombre.toLowerCase().includes(busqueda);

        const coincideCarpeta =
            !carpetaActual || doc.carpeta === carpetaActual;

        return coincideNombre && coincideCarpeta;
    });

    dibujarTabla(resultado);
}

buscador.addEventListener("input", filtrarDocumentos);

// Dibujar tabla
async function dibujarTabla(lista) {

    if (lista.length === 0) {

        tablaDocumentos.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-muted py-4">
                    No se encontraron documentos.
                </td>
            </tr>
        `;

        return;
    }

    let html = "";

    for (const doc of lista) {

        const { data, error } = await supabaseClient.storage
            .from(BUCKET)
            .createSignedUrl(doc.archivo_path, 3600);

        const enlace = error ? "" : data.signedUrl;

        html += `
            <tr>
                <td>${escaparHTML(doc.nombre)}</td>
                <td>${escaparHTML(doc.tipo)}</td>
                <td>${escaparHTML(doc.carpeta)}</td>
                <td>${new Date(doc.created_at).toLocaleDateString("es-MX")}</td>

                <td>
                    ${enlace ? `
                        <a href="${enlace}" target="_blank"
                           class="btn btn-sm btn-success" title="Ver archivo">
                            <i class="bi bi-eye"></i>
                        </a>
                    ` : ""}

                    <button class="btn btn-sm btn-primary"
                        data-accion="editar" data-id="${doc.id}">
                        <i class="bi bi-pencil"></i>
                    </button>

                    <button class="btn btn-sm btn-danger"
                        data-accion="eliminar" data-id="${doc.id}">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }

    tablaDocumentos.innerHTML = html;
}

// Evitar insertar texto del usuario como HTML
function escaparHTML(texto) {
    return String(texto).replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

// Editar y eliminar documentos
tablaDocumentos.addEventListener("click", function(e) {

    const boton = e.target.closest("button[data-accion]");

    if (!boton) return;

    const id = boton.dataset.id;
    const accion = boton.dataset.accion;

    if (accion === "editar") {
        editarDocumento(id);
    }

    if (accion === "eliminar") {
        eliminarDocumento(id);
    }
});

// Editar
function editarDocumento(id) {

    const doc = documentos.find(d => d.id === id);

    if (!doc) return;

    document.getElementById("idDocumento").value = doc.id;
    document.getElementById("nombreDocumento").value = doc.nombre;
    document.getElementById("tipoDocumento").value = doc.tipo;
    document.getElementById("carpetaDocumento").value = doc.carpeta;

    // El archivo es opcional al editar
    document.getElementById("archivoDocumento").required = false;

    modalDocumento.show();
}

// Eliminar
async function eliminarDocumento(id) {

    if (!confirm("¿Estás seguro de eliminar este documento?")) {
        return;
    }

    try {

        const doc = documentos.find(d => d.id === id);

        if (!doc) return;

        const { error } = await supabaseClient
            .from(TABLA)
            .delete()
            .eq("id", id)
            .eq("user_id", usuarioActual.id);

        if (error) throw error;

        await supabaseClient.storage
            .from(BUCKET)
            .remove([doc.archivo_path]);

        alert("Documento eliminado correctamente.");

        await mostrarDocumentos();

    } catch (error) {
        alert("Error al eliminar: " + error.message);
    }
}

// Filtrar por carpetas
document.querySelectorAll("[data-carpeta]").forEach(enlace => {

    enlace.addEventListener("click", function(e) {

        e.preventDefault();

        carpetaActual = this.dataset.carpeta;

        document.querySelectorAll("[data-carpeta]")
            .forEach(item => item.classList.remove("active"));

        this.classList.add("active");

        filtrarDocumentos();
    });

});

// Boton inicio
document.getElementById("btnInicio").addEventListener("click", function(e) {

    e.preventDefault();

    carpetaActual = "";

    document.querySelectorAll("[data-carpeta]")
        .forEach(item => item.classList.remove("active"));

    this.classList.add("active");

    filtrarDocumentos();
});

// Iniciar aplicacion
verificarSesion();