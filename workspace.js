// Una misma página consulta cada espacio mediante el id de su URL.
const workspaceId      = new URLSearchParams(window.location.search).get("id");
const workspaceTitle   = document.getElementById("workspace-title");
const workspaceStatus  = document.getElementById("workspace-status");
const workspaceContent = document.getElementById("workspace-content");

async function loadWorkspace() {
  // Validamos el identificador completo antes de incluirlo en la ruta de la API.
  if (!workspaceId || !/^[1-9]\d*$/.test(workspaceId)) {
    workspaceStatus.textContent = "El identificador del espacio no es válido.";
    return;
  }

  workspaceStatus.textContent = "Cargando espacio…";

  try {
    const response = await fetch("/api/workspaces/" + workspaceId);

    if (response.status === 404) {
      workspaceStatus.textContent = "Espacio no encontrado.";
      return;
    }

    if (!response.ok) {
      throw new Error("No se ha podido consultar el espacio");
    }

    const workspace = await response.json();

    // Mostramos el nombre como texto para evitar que se interprete como HTML.
    workspaceTitle.textContent = workspace.name;
    document.title = workspace.name + " | Workspace Platform";
    workspaceStatus.textContent = "";
    workspaceContent.hidden = false;
  } catch {
    workspaceStatus.textContent = "No se ha podido cargar el espacio. Comprueba que la API esté disponible y recarga la página.";
  }
}

loadWorkspace();
