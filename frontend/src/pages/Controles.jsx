import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Activity, Bot, CheckCircle2, ClipboardCheck, Pencil, Plus, Shield, X } from "lucide-react";
import Sidebar from "../components/Sidebar";
import useAutomaticRefresh from "../hooks/useAutomaticRefresh";
import useRecordFreshness from "../hooks/useRecordFreshness";
import useEditPresence from "../hooks/useEditPresence";
import useUnsavedChanges from "../hooks/useUnsavedChanges";
import ShareLinkButton from "../components/ShareLinkButton";
import { BookmarkButton } from "../components/WorkspaceActions";
import AssistantDrawer from "../components/AssistantDrawer";
import ControlFindings from "../components/ControlFindings";
import { CONTROL_MANAGE_ROLES, RISK_CONTROL_MANAGE_ROLES } from "../constants/planning";
import { assessControlRiskPair, createControl, evaluateControl, getControls, updateControl } from "../services/controlService";
import { getRisks, getRiskMethods, getRiskOwners } from "../services/riskService";
import { getPlanningAudits } from "../services/planningService";
import "./Controles.css";

const EMPTY = { title: "", description: "", type: "PREVENTIVE", frequency: "Monthly", ownerId: "", riskIds: [], rating: 3, note: "" };
const TYPES = { PREVENTIVE: "Preventivo", DETECTIVE: "Detectivo", CORRECTIVE: "Correctivo" };
const RATING_LABELS = ["Muy débil", "Débil", "Parcial", "Favorable", "Muy favorable"];
const RESULT_LABELS = { EFFECTIVE: "Efectivo", INEFFECTIVE: "Inefectivo" };
const BASELINE_METHOD_ID = "vera-5x5-baseline-v1";
const levelSlug = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const PAIR_EMPTY = { designRating: "", effectivenessRating: "", overrideVulnerability: "", note: "", overrideReason: "" };

function Controles() {
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const canManage = RISK_CONTROL_MANAGE_ROLES.includes(user?.role);
  const canCreateOrEvaluate = CONTROL_MANAGE_ROLES.includes(user?.role);
  const [controls, setControls] = useState([]);
  const [risks, setRisks] = useState([]);
  const [riskMethod, setRiskMethod] = useState(null);
  const [audits, setAudits] = useState([]);
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [evaluating, setEvaluating] = useState(null);
  const [pairAssessing, setPairAssessing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [initialForm, setInitialForm] = useState(JSON.stringify(EMPTY));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [assistantFocus, setAssistantFocus] = useState(null);
  const staleEdit = useRecordFreshness(editing, "/api/controls", "controls");
  const otherEditors = useEditPresence("CONTROL", modal && editing ? editing.id : null);

  const load = async () => {
    const [allControls, allRisks] = await Promise.all([getControls(), getRisks()]);
    setControls(allControls);
    setRisks(allRisks);
  };
  useAutomaticRefresh(load, !modal && !saving);
  useEffect(() => {
    Promise.all([getControls(), getRisks(), getRiskMethods(), canManage ? getRiskOwners() : Promise.resolve([])])
      .then(([allControls, allRisks, methods, activeOwners]) => {
        setControls(allControls); setRisks(allRisks); setOwners(activeOwners);
        setRiskMethod(methods.find((method) => method.id === BASELINE_METHOD_ID) || null);
      })
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
    getPlanningAudits().then(setAudits).catch((loadError) => setError(loadError.message));
  }, [canManage]);
  useEffect(() => {
    try {
      const target = decodeURIComponent(location.hash.slice(1));
      if (target.startsWith("control-")) document.getElementById(target)?.scrollIntoView({ block: "center" });
    } catch { /* Un fragmento inválido no altera los controles. */ }
  }, [location.hash, controls]);

  const linkedRiskIds = useMemo(() => new Set(controls.flatMap((control) => control.riskIds)), [controls]);
  const coveredRisks = risks.filter((risk) => linkedRiskIds.has(risk.id)).length;
  const assessments = controls.reduce((sum, control) => sum + control.evaluations.length, 0);
  const pairHistoryItems = controls.flatMap((control) => (control.riskAssessments || []).map((item) => ({
    ...item, controlId: control.id, controlTitle: control.title,
    riskTitle: risks.find((risk) => risk.id === item.riskId)?.title || item.riskId
  })));
  const pairControlLevel = form.designRating && form.effectivenessRating
    ? riskMethod?.controlLevels?.[Math.min(Number(form.designRating), Number(form.effectivenessRating)) - 1] : null;
  const pairDesignGuidance = riskMethod?.controlRatings?.design?.find((rating) => rating.value === Number(form.designRating));
  const pairEffectivenessGuidance = riskMethod?.controlRatings?.effectiveness?.find((rating) => rating.value === Number(form.effectivenessRating));
  const pairVulnerability = pairControlLevel && pairAssessing
    ? riskMethod?.vulnerabilityMatrix?.[riskMethod.levels.indexOf(pairAssessing.risk.level)]?.[riskMethod.controlLevels.indexOf(pairControlLevel)] : null;
  const renderPairCell = (control, risk) => {
    const linked = (control.riskIds || []).includes(risk.id);
    if (!linked) return <td key={control.id} className="coverage-none">—</td>;
    const history = (control.riskAssessments || []).filter((item) => item.riskId === risk.id);
    const latest = history.at(-1);
    const current = latest?.isCurrent === true;
    const baselineReady = risk.methodId === BASELINE_METHOD_ID && risk.assessmentStage === "INHERENT";
    return <td key={control.id} className="coverage-linked">
      {current ? <><strong className={`risk-badge risk-${levelSlug(latest.vulnerability)}`}>{latest.vulnerability}</strong><small>{latest.controlLevel} · vínculo v{latest.version}</small></>
        : <><strong>{latest ? "Revisión requerida" : baselineReady ? "Sin evaluar" : "Inherente 5×5 requerido"}</strong><small>{latest ? "Cambió la evaluación del riesgo o control" : "Vulnerabilidad por vínculo"}</small></>}
      {canCreateOrEvaluate && <button type="button" className="pair-assessment-action" disabled={!baselineReady || !riskMethod}
        title={!riskMethod ? "No se pudo cargar el método de evaluación" : baselineReady ? `Evaluar ${risk.id} contra ${control.id}` : "Evalúa primero el riesgo inherente con matriz 5×5"}
        onClick={() => openPairAssessment(control, risk)}>{latest ? "Reevaluar" : "Evaluar"}</button>}
    </td>;
  };

  const confirmDiscard = useUnsavedChanges(modal, form, initialForm);
  const openForm = (next) => { setInitialForm(JSON.stringify(next)); setForm(next); setError(""); setModal(true); };
  const openCreate = () => { setEditing(null); setEvaluating(null); openForm({ ...EMPTY, ownerId: user?.role === "AUDITOR" ? String(user.id) : "", riskIds: risks.slice(0, 1).map((risk) => risk.id) }); };
  const openEdit = (control) => { setEditing(control); setEvaluating(null); openForm({ title: control.title, description: control.description, type: control.type, frequency: control.frequency, ownerId: String(control.ownerId), riskIds: control.riskIds, rating: control.effectiveness, note: "" }); };
  const openEvaluation = (control) => { setEvaluating(control); setEditing(null); openForm({ rating: control.effectiveness, note: "" }); };
  const openPairAssessment = (control, risk) => {
    setEditing(null); setEvaluating(null); setPairAssessing({ control, risk });
    openForm({ ...PAIR_EMPTY, expectedStorageVersion: control.storageVersion, expectedUpdatedAt: control.updatedAt || null });
  };
  const finishModal = () => { setModal(false); setEditing(null); setEvaluating(null); setPairAssessing(null); setError(""); };
  const closeModal = () => { if (confirmDiscard()) finishModal(); };
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      if (pairAssessing) {
        await assessControlRiskPair(pairAssessing.control.id, pairAssessing.risk.id, form);
      } else if (evaluating) await evaluateControl(evaluating.id, form);
      else if (editing) await updateControl(editing.id, { ...form, expectedStorageVersion: editing.storageVersion,
        expectedUpdatedAt: editing.updatedAt });
      else await createControl(form);
      await load(); setMessage(pairAssessing ? "Vulnerabilidad del vínculo evaluada y guardada en el historial." : evaluating ? "Evaluación añadida al historial." : editing ? "Control actualizado." : "Control registrado."); finishModal();
    } catch (submitError) { setError(submitError.message); }
    finally { setSaving(false); }
  };
  const toggleRisk = (riskId) => setForm((current) => ({ ...current, riskIds: current.riskIds.includes(riskId) ? current.riskIds.filter((id) => id !== riskId) : [...current.riskIds, riskId] }));

  return <div className="dashboard-layout">
    <Sidebar active="controles" />
    <main className="dashboard-main"><section className="dashboard-content controls-page">
      <header className="dashboard-header"><div><span className="eyebrow">RELACIONES Y VALORACIONES</span><h1>Mapa de controles</h1><p>Consulta qué controles se vinculan a los riesgos y su historial de valoraciones preliminares.</p></div>{canCreateOrEvaluate && <button className="primary-action" onClick={openCreate} disabled={!risks.length}><Plus size={18} /> Nuevo control</button>}</header>
      {message && <p className="control-feedback success" role="status">{message}</p>}{error && !modal && <p className="control-feedback error" role="alert">{error}</p>}
      <div className="control-kpis"><article><span>Controles registrados</span><strong>{controls.length}</strong><small>en los expedientes visibles</small></article><article><span>Riesgos con vínculo</span><strong>{coveredRisks} / {risks.length}</strong><small>vínculo declarado con al menos un control</small></article><article><span>Valoraciones registradas</span><strong>{assessments}</strong><small>incluye la valoración inicial de cada control</small></article></div>
      <section className="coverage-panel"><div className="control-section-heading"><div><span className="eyebrow">RELACIONES VISIBLES</span><h2>Matriz de vínculos</h2></div><span>{risks.length} riesgos · {controls.length} controles</span></div>
        <p className="coverage-qualification">Un vínculo y una calificación preliminar no demuestran que el control opere, reduzca el riesgo o cumpla una obligación. Eso requiere una prueba documentada.</p>
      {loading ? <p className="control-empty" role="status">Cargando matriz...</p> : !risks.length ? <div className="control-empty"><Shield size={22} /><div><b>Primero registra un riesgo</b><p>La matriz se construye con los riesgos y controles visibles. Un vínculo no demuestra eficacia.</p></div></div> : !controls.length ? <div className="control-empty"><Shield size={22} /><div><b>Aún no hay controles vinculados</b><p>Agrega un control para empezar a visualizar las relaciones con riesgos.</p></div></div> : <div className="coverage-scroll" tabIndex="0" role="region" aria-label="Matriz de vínculos; desplázate para consultar más controles"><table className="coverage-matrix"><thead><tr><th>Riesgo</th>{controls.map((control) => <th key={control.id}><span>{control.id}</span>{control.title}</th>)}</tr></thead><tbody>{risks.map((risk) => <tr key={risk.id}><th><span className={`risk-badge risk-${levelSlug(risk.level)}`}>{risk.level}</span><b>{risk.title}</b><small>{risk.area}</small></th>{controls.map((control) => renderPairCell(control, risk))}</tr>)}</tbody></table><p className="coverage-legend"><span className="coverage-linked">Vulnerabilidad por vínculo</span><span className="coverage-none">— sin vínculo</span></p></div>}
      </section>
      <div className="control-section-heading control-list-heading"><div><span className="eyebrow">DETALLE OPERATIVO</span><h2>Controles registrados</h2></div><span>{controls.length} controles</span></div>
      {loading ? null : controls.length === 0 ? <div className="control-empty">Los controles registrados aparecerán aquí.</div> : <div className="control-list">{controls.map((control) => <article className="control-card" id={`control-${control.id}`} key={control.id}><div className="control-card-icon"><ClipboardCheck size={21} /></div><div className="control-card-content"><div className="control-card-top"><span className="control-id">{control.id}</span><span className="control-type">{TYPES[control.type]}</span><span className="effectiveness-pill">{RESULT_LABELS[control.effectivenessResult]} · {RATING_LABELS[control.effectiveness - 1]} · {control.effectiveness}/5</span></div><h3>{control.title}</h3><p>{control.description}</p><div className="control-card-meta"><span><b>Responsable:</b> {control.ownerName}</span><span><b>Frecuencia:</b> {control.frequency}</span><span><b>Riesgos vinculados:</b> {control.riskIds.length}</span><span><b>Valoraciones:</b> {control.evaluations.length}</span></div><details className="control-history"><summary><Activity size={15} /> Historial de valoraciones</summary><ol>{[...control.evaluations].reverse().map((evaluation) => <li key={evaluation.version}><b>Versión {evaluation.version} · {RESULT_LABELS[ evaluation.result]} · calificación {evaluation.rating}/5</b><p>{evaluation.note}</p><small>{evaluation.assessedBy.username} · {new Date(evaluation.assessedAt).toLocaleString("es-MX")}</small></li>)}</ol></details></div><div className="control-actions"><ShareLinkButton path={`/controles#control-${encodeURIComponent(control.id)}`} /><BookmarkButton userId={user?.roleTour ? null : user?.id} path={`/controles#control-${encodeURIComponent(control.id)}`} label={`Control ${control.id}`} /><button type="button" onClick={() => setAssistantFocus({ type: "control", id: control.id, title: control.title })}><Bot size={15} /> Analizar con IA</button>{canManage && <button onClick={() => openEdit(control)}><Pencil size={15} /> Editar</button>}{canCreateOrEvaluate && <button onClick={() => openEvaluation(control)}><CheckCircle2 size={15} /> Evaluar</button>}</div></article>)}</div>}
      {pairHistoryItems.length > 0 && <details className="pair-history-panel"><summary>Historial de vulnerabilidades por riesgo ({pairHistoryItems.length})</summary><ol>{[...pairHistoryItems].reverse().map((item) => <li key={`${item.controlId}-${item.riskId}-${item.version}`}><b>{item.riskTitle} · {item.controlTitle} · {item.vulnerability}{item.isCurrent ? " · vigente" : " · requiere revisión"}</b><p>{item.note}</p><small>{item.assessedBy?.name || "Usuario"} · {new Date(item.assessedAt).toLocaleString("es-MX")} · matriz {item.matrixVersion} · diseño {item.designRating}/5 · efectividad {item.effectivenessRating}/5 · nivel {item.controlLevel}{item.overrideVulnerability ? ` · excepción ${item.overrideVulnerability}` : ""}{item.overrideReason ? ` · Motivo: ${item.overrideReason}` : ""}</small></li>)}</ol></details>}
      <ControlFindings controls={controls} risks={risks} audits={audits} owners={owners} user={user} />
    </section></main>
    {assistantFocus && <AssistantDrawer key={assistantFocus.id} focus={assistantFocus} onClose={() => setAssistantFocus(null)} />}
    {modal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><form className="proposal-modal control-modal" onSubmit={submit}><div className="modal-header"><div><span className="eyebrow">{pairAssessing ? `VÍNCULO ${pairAssessing.risk.id} · ${pairAssessing.control.id}` : evaluating ? `EVALUACIÓN ${evaluating.id}` : editing ? `EDITAR ${editing.id}` : "NUEVO CONTROL"}</span><h2>{pairAssessing ? "Evaluar vínculo riesgo–control" : evaluating ? "Añadir valoración" : editing ? "Editar control" : "Registrar control"}</h2><p>{pairAssessing ? "Registra diseño, efectividad y una reevaluación residual sustentada en evidencia." : evaluating ? "La valoración preliminar se agrega al historial sin reemplazar las anteriores. No sustituye una prueba de diseño u operación." : "Define su tipo, responsable y los riesgos que ayuda a tratar."}</p></div><button type="button" className="modal-close" onClick={closeModal} aria-label="Cerrar"><X size={20} /></button></div>{error && <p className="control-feedback error">{error}</p>}{editing && staleEdit && <p className="control-feedback error" role="alert">Este control cambió o dejó de estar disponible mientras lo editabas. Copia tus cambios si los necesitas y vuelve a consultar la lista. <button type="button" onClick={() => load().then(closeModal).catch((cause) => setError(cause.message))}>Consultar lista actual</button></p>}{editing && otherEditors.length > 0 && <p className="control-feedback" role="status">También está editando este control: {otherEditors.map((person) => person.name).join(", ")}. Antes de guardar, comprueba si hubo cambios.</p>}<div className="proposal-form-grid">
      {pairAssessing && <>
        <div className="full-width pair-assessment-context"><b>{pairAssessing.risk.title}</b><span>Riesgo inherente: {pairAssessing.risk.level} · Probabilidad {pairAssessing.risk.likelihood}/5 · Impacto {pairAssessing.risk.impact}/5</span><small>{pairAssessing.control.title} · La vulnerabilidad se calcula con las matrices versionadas del método. Esta línea base requiere validación institucional.</small></div>
        <label>Diseño del control<select required value={form.designRating} onChange={(event) => setForm({ ...form, designRating: event.target.value })}><option value="">Seleccionar</option>{riskMethod?.controlRatings?.design?.map((rating) => <option key={rating.value} value={rating.value}>{rating.value} · {rating.label}</option>)}</select>{pairDesignGuidance && <small className="pair-rating-guidance">{pairDesignGuidance.description} Evidencia requerida: {pairDesignGuidance.evidenceRequired}</small>}</label>
        <label>Efectividad observada<select required value={form.effectivenessRating} onChange={(event) => setForm({ ...form, effectivenessRating: event.target.value })}><option value="">Seleccionar</option>{riskMethod?.controlRatings?.effectiveness?.map((rating) => <option key={rating.value} value={rating.value}>{rating.value} · {rating.label}</option>)}</select>{pairEffectivenessGuidance && <small className="pair-rating-guidance">{pairEffectivenessGuidance.description} Evidencia requerida: {pairEffectivenessGuidance.evidenceRequired}</small>}</label>
        <p className="full-width pair-assessment-result">Nivel de control (el menor entre diseño y efectividad): <b>{pairControlLevel || "Pendiente de evaluar"}</b></p>
        <p className="full-width pair-assessment-result">Vulnerabilidad según riesgo inherente y nivel de control: <b>{pairVulnerability || "Pendiente de evaluar"}</b></p>
        <label className="full-width">Excepción de categoría (opcional)<select value={form.overrideVulnerability} onChange={(event) => setForm({ ...form, overrideVulnerability: event.target.value, overrideReason: event.target.value ? form.overrideReason : "" })}><option value="">Sin excepción · usar el cálculo</option>{riskMethod?.levels?.map((level) => <option key={level} value={level}>{level}</option>)}</select><small>Si la evidencia requiere apartarse del cálculo, selecciona una categoría y documenta el motivo.</small></label>
        {form.overrideVulnerability && <label className="full-width">Motivo de la excepción<textarea required minLength={10} maxLength={1000} value={form.overrideReason} onChange={(event) => setForm({ ...form, overrideReason: event.target.value })} placeholder="Explica la evidencia que justifica esta excepción." /></label>}
        <label className="full-width">Evidencia, periodo/muestra y justificación<textarea required minLength={20} maxLength={2000} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Describe la evidencia revisada, el periodo o la muestra y los resultados observados." /></label>
      </>}
      {!evaluating && !pairAssessing && <><label className="full-width">Nombre del control<input required minLength="3" maxLength="120" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label><label className="full-width">Descripción<textarea required minLength="10" maxLength="1000" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label>Tipo<select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{Object.entries(TYPES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>Frecuencia<select value={form.frequency} onChange={(event) => setForm({ ...form, frequency: event.target.value })}>{["Daily", "Weekly", "Monthly", "Quarterly", "Annually"].map((frequency) => <option key={frequency}>{frequency}</option>)}</select></label>{canManage ? <label className="full-width">Responsable<select required value={form.ownerId} onChange={(event) => setForm({ ...form, ownerId: event.target.value })}><option value="">Seleccionar responsable</option>{owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name} · {owner.role}</option>)}</select></label> : <label className="full-width">Responsable<input readOnly value={user?.name || user?.username || "Cuenta actual"} /></label>}<fieldset className="risk-link-picker full-width"><legend>Riesgos relacionados</legend>{risks.map((risk) => <label key={risk.id}><input type="checkbox" checked={form.riskIds.includes(risk.id)} onChange={() => toggleRisk(risk.id)} /><span className={`risk-badge risk-${levelSlug(risk.level)}`}>{risk.level}</span>{risk.title}</label>)}{risks.length === 0 && <small>Registra riesgos antes de crear controles.</small>}</fieldset></>}
      {!editing && !pairAssessing && <><label className="full-width">Calificación preliminar<select value={form.rating} onChange={(event) => setForm({ ...form, rating: Number(event.target.value) })}>{RATING_LABELS.map((label, index) => <option value={index + 1} key={label}>{index + 1} · {label}</option>)}</select><small>Resultado: {form.rating >= 4 ? "Efectivo" : "Inefectivo"} (4–5 efectivo, 1–3 inefectivo).</small></label><label className="full-width">Justificación<textarea required minLength="10" maxLength="500" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="Resume la evidencia usada para esta evaluación." /></label></>}
    </div><div className="modal-actions"><button type="button" className="secondary-action" onClick={closeModal}>Cancelar</button><button type="submit" className="primary-action" disabled={saving || staleEdit || (!evaluating && !pairAssessing && form.riskIds.length === 0)}>{saving ? "Guardando..." : pairAssessing ? "Guardar evaluación del vínculo" : evaluating ? "Guardar evaluación" : editing ? "Guardar cambios" : "Crear control"}</button></div></form></div>}
  </div>;
}

export default Controles;
