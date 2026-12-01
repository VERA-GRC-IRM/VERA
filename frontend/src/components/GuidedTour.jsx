import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { ROLE_LABELS } from "../constants/roles";
import {
  getTutorialProgress,
  markTutorialAsViewed
} from "../services/guidedTourService";
import "./GuidedTour.css";

const PROPOSAL_CREATE_ROLES = [
  "SUPER_ADMIN",
  "GERENTE",
  "JEFATURA"
];

const PROPOSAL_APPROVE_ROLES = [
  "SUPER_ADMIN",
  "GERENTE"
];

const AUDIT_MANAGE_ROLES = [
  "SUPER_ADMIN",
  "GERENTE"
];

const AUDIT_RECORD_ROLES = [
  "SUPER_ADMIN",
  "GERENTE",
  "AUDITOR"
];

const pathMatches = (currentPath, expectedPath) => {
  if (currentPath === expectedPath) return true;

  // El expediente de una auditoría utiliza una ruta dinámica.
  return expectedPath === "/auditorias-activas" &&
    currentPath.startsWith("/auditorias-activas/");
};

const buildTourSteps = (role) => {
  const steps = [
    {
      path: "/dashboard",
      target: "dashboard-header",
      title: "Bienvenido a VERA",
      description:
        "Este es tu panel principal. Aquí puedes consultar el estado general del portafolio, las actividades pendientes y la información disponible para tu rol."
    }
  ];

  if (PROPOSAL_CREATE_ROLES.includes(role)) {
    steps.push(
      {
        path: "/planificacion",
        target: "planning-header",
        title: "1. Accede a Planificación",
        description:
          "En el menú lateral selecciona Planificación. Esta sección permite registrar propuestas de auditoría y consultar su estado. Para comenzar, utiliza el botón Nueva propuesta."
      },
      {
        path: "/planificacion",
        target: "proposal-create-button",
        title: "2. Abre una nueva propuesta",
        description:
          "Selecciona Nueva propuesta para abrir el formulario. Si deseas seguir el tutorial paso a paso, puedes abrirlo ahora y después avanzar con el botón Siguiente."
      },
      {
        path: "/planificacion",
        target: "proposal-form",
        title: "3. Completa la información",
        description:
          "Registra el título y el área que se revisará. Selecciona la unidad organizativa y vincula procesos, servicios u objetivos del mapa del negocio cuando corresponda. Después selecciona al responsable y el tipo de auditoría (interna o externa)."
      },
      {
        path: "/planificacion",
        target: "proposal-form",
        title: "4. Define el riesgo y el periodo",
        description:
          "Indica la probabilidad y el impacto del riesgo, el trimestre y el año estimados, y las fechas de inicio y fin. Las horas planeadas son opcionales. Finalmente, escribe el objetivo, el alcance y la justificación: explica qué se revisará, qué se busca aclarar y por qué es necesaria la auditoría."
      },
      {
        path: "/planificacion",
        target: "proposal-form",
        title: "5. Envía la propuesta",
        description:
          "Revisa que los datos estén completos y selecciona Abrir propuesta. VERA guardará la iniciativa con estado abierto para que pueda consultarse y continuar el proceso de aprobación. No se convierte automáticamente en una auditoría activa."
      }
    );

    if (PROPOSAL_APPROVE_ROLES.includes(role)) {
      steps.push({
        path: "/planificacion",
        target: "planning-list",
        title: "6. Revisa y decide",
        description:
          "En Propuestas abiertas selecciona una propuesta para consultar su objetivo, alcance, responsable, periodo y riesgo. Como tu rol puede aprobar, puedes aprobarla o rechazarla. Para aprobarla debe definirse el trimestre estimado; para rechazarla se debe registrar el motivo."
      });
    } else {
      steps.push({
        path: "/planificacion",
        target: "planning-list",
        title: "6. Da seguimiento a la propuesta",
        description:
          "Consulta las propuestas abiertas y revisa su estado. JEFATURA puede registrar y dar seguimiento a propuestas, pero la aprobación o el rechazo corresponde a GERENTE y SUPER_ADMIN."
      });
    }
  } else if (role === "DIRECTOR") {
    steps.push({
      path: "/planificacion",
      target: "planning-list",
      title: "Consulta de propuestas",
      description:
        "En Planificación puedes consultar las propuestas, su objetivo, alcance, responsable y estado. Tu rol es de solo lectura: no puedes crear, editar, aprobar ni rechazar propuestas."
    });
  }

  steps.push(
    {
      path: "/auditorias-activas",
      target: "audits-header",
      title: "7. Consulta las auditorías",
      description:
        "En Auditorías activas encontrarás el resumen de auditorías en curso y las propuestas aprobadas que están pendientes de inicio. Revisa el título, área, responsable, periodo y nivel de riesgo para identificar el expediente que necesitas consultar."
    },
    {
      path: "/auditorias-activas",
      target: "approved-audit-list",
      title: "8. Inicio de una auditoría",
      description: AUDIT_MANAGE_ROLES.includes(role)
        ? "En Aprobadas pendientes de inicio, revisa que la propuesta esté lista. Selecciona Iniciar auditoría para pasarla a ejecución. Esta acción está disponible para GERENTE y SUPER_ADMIN."
        : "Las auditorías aprobadas aparecen en esta sección antes de iniciar su ejecución. Puedes consultar su información, pero no iniciar ni modificar el flujo de la auditoría."
    },
    {
      path: "/auditorias-activas",
      target: "active-audit-list",
      title: "9. Abre el expediente",
      description:
        "En Auditorías en curso, selecciona la tarjeta de una auditoría para abrir su expediente. Allí encontrarás el resumen, el responsable, el periodo y las secciones de trabajo. Puedes volver a la lista utilizando Volver a auditorías."
    },
    {
      path: "/auditorias-activas",
      target: "audit-workflow",
      title: "10. Sigue las etapas de gobierno",
      description:
        "El expediente organiza el trabajo en estas etapas: Plan anual, Plan trimestral, Inicio, Kickoff, Understanding, Ejecución y progreso, Supervisión, Cierre y Reporte. Revisa la etapa actual y su avance antes de continuar. Follow-up aparece bloqueado en la versión actual."
    },
    {
      path: "/auditorias-activas",
      target: "audit-tabs",
      title: "11. Consulta la información del expediente",
      description:
        "Utiliza las pestañas Expediente, Riesgos, Controles, Hallazgos, Evidencias y Actividad para consultar la información relacionada. Los registros se vinculan a la auditoría para conservar el contexto del trabajo realizado."
    },
    {
      path: "/auditorias-activas",
      target: "audit-records",
      title: "12. Registra riesgos, controles y hallazgos",
      description: AUDIT_RECORD_ROLES.includes(role)
        ? role === "AUDITOR"
          ? "AUDITOR puede registrar controles y hallazgos. Para registrar un control, primero debe existir un riesgo vinculado. En un hallazgo debes indicar título, descripción, causa raíz, severidad y responsable; también puedes asociarlo a un riesgo y a un control inefectivo."
          : "GERENTE y SUPER_ADMIN pueden administrar los riesgos y modificar controles y hallazgos. AUDITOR también puede registrar controles y hallazgos, pero no administrar riesgos ni editar esos registros existentes."
        : "Tu rol permite consultar los riesgos, controles y hallazgos del expediente, pero no crear ni modificar esos registros."
    },
    {
      path: "/auditorias-activas",
      target: "audit-report",
      title: "13. Revisa las evidencias y el reporte",
      description: AUDIT_MANAGE_ROLES.includes(role)
        ? "GERENTE y SUPER_ADMIN pueden adjuntar evidencias a la auditoría. Revisa que cada archivo corresponda al expediente. En la etapa Reporte puedes consultar el resumen de riesgos, controles, hallazgos y evidencias, y acceder a las opciones de descarga CSV o PDF."
        : "Consulta las evidencias y los resultados disponibles para tu rol. El reporte reúne los riesgos, controles, hallazgos y evidencias vinculados a la auditoría. Las opciones de modificación y carga de archivos están limitadas a los roles autorizados."
    }
  );

  return steps;
};

function GuidedTour() {
  const navigate = useNavigate();
  const location = useLocation();

  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [viewed, setViewed] = useState(false);
  const [savingViewed, setSavingViewed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [position, setPosition] = useState(null);

  const cardRef = useRef(null);
  const dragRef = useRef(null);

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  }, [location.pathname]);

  const steps = useMemo(
    () => buildTourSteps(user?.role),
    [user?.role]
  );

  const currentStep = steps[stepIndex];

  const navigateRef = useRef(navigate);
  const stepsRef = useRef(steps);

  navigateRef.current = navigate;
  stepsRef.current = steps;

  const isPublicRoute = [
    "/",
    "/registro",
    "/acerca",
    "/soluciones",
    "/confianza",
    "/tecnologia",
    "/privacidad"
  ].includes(location.pathname);

  const clearHighlight = useCallback(() => {
    document
      .querySelectorAll(".vera-tour-highlight")
      .forEach((element) => {
        element.classList.remove("vera-tour-highlight");
      });
  }, []);

  const handleDragStart = (event) => {
    // Solo arrastrar con el botón principal del mouse.
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    // Evitar que pulsar la X inicie el arrastre.
    if (event.target.closest("button")) {
      return;
    }

    const card = cardRef.current;

    if (!card) return;

    const rect = card.getBoundingClientRect();

    dragRef.current = {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top
    };

    setPosition({
      x: rect.left,
      y: rect.top
    });

    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event) => {
    if (!dragRef.current || !cardRef.current) return;

    const card = cardRef.current;

    const width = card.offsetWidth;
    const height = card.offsetHeight;

    const x = event.clientX - dragRef.current.offsetX;
    const y = event.clientY - dragRef.current.offsetY;

    // Mantener la tarjeta dentro de los límites de la pantalla.
    const maxX = window.innerWidth - width;
    const maxY = window.innerHeight - height;

    setPosition({
      x: Math.max(0, Math.min(x, maxX)),
      y: Math.max(0, Math.min(y, maxY))
    });
  };

  const handleDragEnd = (event) => {
    dragRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const closeTour = useCallback(async () => {
    if (savingViewed) return;

    try {
      setSavingViewed(true);
      setError("");

      // Primero se guarda en el backend.
      await markTutorialAsViewed();

      // Solo se cierra cuando Supabase confirma el registro.
      setViewed(true);
      setActive(false);
      clearHighlight();
    } catch (error) {
      setError(
        `No se pudo guardar que ya viste el tutorial: ${error.message}. Intenta cerrar nuevamente.`
      );
    } finally {
      setSavingViewed(false);
    }
  }, [savingViewed, clearHighlight]);

  const startTour = useCallback(() => {
    if (!steps.length || user?.roleTour) return;

    setError("");
    setStepIndex(0);
    setActive(true);
    navigate(steps[0].path);
  }, [navigate, steps, user?.roleTour]);


  // Primera sesión: consultar el estado persistido en el backend.
  useEffect(() => {
    if (
      isPublicRoute ||
      !user?.id ||
      user.roleTour ||
      !localStorage.getItem("token")
    ) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;

    setLoading(true);

    getTutorialProgress()
      .then((progress) => {
        if (cancelled) return;

        if (!progress.viewed && stepsRef.current.length) {
          setStepIndex(0);
          setActive(true);

          navigateRef.current(stepsRef.current[0].path);
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(
            `No se pudo consultar el estado del tutorial: ${loadError.message}`
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.roleTour, isPublicRoute]);

  // El menú lateral permite volver a abrirlo después de completarlo.
  useEffect(() => {
    const handleOpen = () => startTour();

    window.addEventListener("vera:open-guided-tour", handleOpen);

    return () => {
      window.removeEventListener("vera:open-guided-tour", handleOpen);
    };
  }, [startTour]);

  // Resaltar el elemento de la pantalla correspondiente al paso.
  useEffect(() => {
    if (!active || !currentStep) return undefined;

    if (!pathMatches(location.pathname, currentStep.path)) {
      navigate(currentStep.path);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      clearHighlight();

      if (!currentStep.target) return;

      const target = document.querySelector(
        `[data-tour="${currentStep.target}"]`
      );

      if (!target) return;

      target.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

      target.classList.add("vera-tour-highlight");
    }, 250);

    return () => {
      window.clearTimeout(timer);
      clearHighlight();
    };
  }, [
    active,
    currentStep,
    location.pathname,
    navigate,
    clearHighlight
  ]);

  useEffect(() => {
    if (!active) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeTour();
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, closeTour]);

  const navigateToStep = useCallback(
    (step) => {
      if (!pathMatches(location.pathname, step.path)) {
        navigate(step.path);
      }
    },
    [location.pathname, navigate]
  );

  const previousStep = () => {
    if (stepIndex <= 0) return;

    const previous = stepIndex - 1;

    setStepIndex(previous);
    navigateToStep(steps[previous]);
  };

  const nextStep = async () => {
    if (stepIndex < steps.length - 1) {
      const next = stepIndex + 1;

      setStepIndex(next);
      navigateToStep(steps[next]);
      return;
    }

    await closeTour();
  };

  if (!user || user.roleTour || !steps.length) return null;

  return (
    <>
      {active && currentStep && (
        <section
          ref={cardRef}
          className={`guided-tour-card ${position ? "is-positioned" : ""}`}
          role="dialog"
          aria-modal="false"
          aria-labelledby="guided-tour-title"
          aria-describedby="guided-tour-description"
          style={
            position
              ? {
                left: `${position.x}px`,
                top: `${position.y}px`
              }
              : undefined
          }
        >
          <div
            className="guided-tour-header guided-tour-drag-handle"
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
          >
            <div>
              <span>
                TUTORIAL DE VERA · {ROLE_LABELS[user.role] || user.role}
              </span>
              <small>
                Paso {stepIndex + 1} de {steps.length}
              </small>
            </div>

            <button
              type="button"
              onClick={closeTour}
              disabled={savingViewed}
              aria-label="Cerrar tutorial"
            >
              <X size={19} />
            </button>
          </div>

          <div
            className="guided-tour-progress"
            role="progressbar"
            aria-label="Progreso del tutorial"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={stepIndex + 1}
          >
            <span
              style={{
                width: `${((stepIndex + 1) / steps.length) * 100}%`
              }}
            />
          </div>

          <div className="guided-tour-content">
            <h2 id="guided-tour-title" tabIndex={-1}>
              {currentStep.title}
            </h2>

            <p id="guided-tour-description">
              {currentStep.description}
            </p>

            {error && (
              <p className="guided-tour-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="guided-tour-footer">
            <button
              type="button"
              className="tour-secondary"
              onClick={previousStep}
              disabled={stepIndex === 0 || savingViewed}
            >
              <ChevronLeft size={17} />
              Anterior
            </button>

            <button
              type="button"
              className="tour-primary"
              onClick={nextStep}
              disabled={savingViewed}
            >
              {stepIndex === steps.length - 1
                ? "Finalizar tutorial"
                : "Siguiente"}

              {stepIndex !== steps.length - 1 && (
                <ChevronRight size={17} />
              )}
            </button>
          </div>
        </section>
      )}
    </>
  );
}

export default GuidedTour;