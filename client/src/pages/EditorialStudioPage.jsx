// Vernissage Editorial Publishing Studio (/studio/:publicationId and /exhibitions/:exhibitionId/publish).
// Full 3-pane magazine design studio: left rail (Pages / Artworks / Issue metadata), center live
// editorial stage (single page or spread + print bleed guides), right inspector (Page copy & layout /
// Template, Typography & Print Specs / Grounded Editorial Assistant).
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { apiAssetUrl } from '../api/collection.js';
import { getApiError } from '../api/http.js';
import {
  assistPublication,
  createPublication,
  deletePublication,
  getPublication,
  recomposePublication,
  updatePublication,
} from '../api/publications.js';
import EditorialFlipbook from '../components/editorial/EditorialFlipbook.jsx';
import EditorialPageCanvas from '../components/editorial/EditorialPageCanvas.jsx';
import PdfExportModal from '../components/editorial/PdfExportModal.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Modal from '../components/ui/Modal.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import {
  BODY_FONTS,
  EDITORIAL_TEMPLATES,
  HEADING_FONTS,
  PAGE_LAYOUT_OPTIONS,
  PAGE_TYPE_LABELS,
  PRINT_PAGE_DIMENSIONS_MM,
  TEMPLATE_LIST,
  autoComposePages,
  createBlankPage,
} from '../utils/editorialTemplates.js';

function StartFromExhibition({ exhibitionId }) {
  useDocumentTitle('New Publication · Editorial Studio');
  const navigate = useNavigate();
  const [template, setTemplate] = useState('luxury-editorial');
  const [issueNumber, setIssueNumber] = useState('Issue No. 01');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate() {
    setCreating(true);
    setError('');
    try {
      const data = await createPublication({ exhibitionId, template, issueNumber });
      navigate(`/studio/${data.publication._id}`, { replace: true });
    } catch (err) {
      setError(getApiError(err, 'Could not create publication from this exhibition.').message);
      setCreating(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
      <div className="border-b border-ink/10 pb-8">
        <p className="text-xs font-medium tracking-[0.28em] text-antique-gold uppercase">
          Editorial Publishing Studio
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal text-ink sm:text-5xl">
          Choose an Editorial Direction
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">
          Your exhibition’s artworks, wall texts, and visitor comments will be automatically composed
          into a multi-page magazine. Every page, typeface, color, and print margin remains fully
          editable.
        </p>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        {TEMPLATE_LIST.map((tpl) => {
          const active = template === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => setTemplate(tpl.id)}
              className={`flex flex-col rounded-2xl border p-6 text-left transition-all ${
                active
                  ? 'border-ink bg-ivory shadow-md ring-1 ring-ink'
                  : 'border-ink/15 bg-ivory/80 hover:border-antique-gold/60'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-medium tracking-[0.22em] text-ink-soft uppercase">
                  {tpl.reference}
                </span>
                <span className="flex items-center gap-1.5" aria-hidden="true">
                  <span
                    className="size-3.5 rounded-full border border-ink/20"
                    style={{ backgroundColor: tpl.palette.paper }}
                  />
                  <span
                    className="size-3.5 rounded-full border border-ink/20"
                    style={{ backgroundColor: tpl.palette.ink }}
                  />
                  <span
                    className="size-3.5 rounded-full border border-ink/20"
                    style={{ backgroundColor: tpl.palette.accent }}
                  />
                </span>
              </div>
              <h2 className="mt-2 font-serif text-2xl text-ink">{tpl.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">{tpl.description}</p>
              <p className="mt-4 border-t border-ink/10 pt-3 text-[11px] text-ink-soft">
                Default trim: {PRINT_PAGE_DIMENSIONS_MM[tpl.printSpec.pageSize]?.label} ·{' '}
                {tpl.printSpec.bleedMm}mm bleed
              </p>
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-ink/12 bg-ivory/90 p-5">
        <div className="w-full max-w-xs">
          <label htmlFor="issue-no" className="mb-1 block text-xs font-medium text-ink">
            Issue number
          </label>
          <input
            id="issue-no"
            type="text"
            value={issueNumber}
            maxLength={40}
            onChange={(e) => setIssueNumber(e.target.value)}
            className="w-full rounded-lg border border-ink/20 bg-cream px-3 py-2 text-sm text-ink focus:border-antique-gold focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" to={`/exhibitions/${exhibitionId}`}>
            Cancel
          </Button>
          <Button loading={creating} onClick={handleCreate}>
            Open in Publishing Studio
          </Button>
        </div>
      </div>

      <ErrorMessage message={error} className="mt-5" />
    </main>
  );
}

function StudioWorkspace({ publicationId }) {
  const navigate = useNavigate();
  const [pub, setPub] = useState(null);
  const [sourceArtworks, setSourceArtworks] = useState([]);
  const [sourceComments, setSourceComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [leftTab, setLeftTab] = useState('pages'); // 'pages' | 'artworks' | 'issue'
  const [rightTab, setRightTab] = useState('page'); // 'page' | 'design' | 'assistant'
  const [stageMode, setStageMode] = useState('single'); // 'single' | 'spread'
  const [showPrintGuides, setShowPrintGuides] = useState(false);

  const [saving, setSaving] = useState(false);
  const [recomposing, setRecomposing] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [dirty, setDirty] = useState(false);

  const [flipbookOpen, setFlipbookOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Editorial assistant state
  const [assistMode, setAssistMode] = useState('foreword');
  const [assistTone, setAssistTone] = useState('editorial');
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistResult, setAssistResult] = useState(null);
  const [assistError, setAssistError] = useState('');

  useDocumentTitle(pub ? `${pub.title} · Editorial Studio` : 'Editorial Studio');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getPublication(publicationId, { signal: controller.signal })
      .then((res) => {
        setPub(res.publication);
        setSourceArtworks(res.sourceArtworks || []);
        setSourceComments(res.sourceComments || []);
        setSelectedIndex(0);
        setDirty(false);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(getApiError(err, 'Could not load this publication.').message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [publicationId]);

  const orderedSourceArtworks = useMemo(() => {
    if (!pub) return sourceArtworks;
    const byKey = new Map(sourceArtworks.map((a) => [a.itemKey, a]));
    const includedKeys = pub.includedItemKeys || [];
    const ordered = [];
    for (const k of includedKeys) {
      if (byKey.has(k)) ordered.push(byKey.get(k));
    }
    const seen = new Set(ordered.map((a) => a.itemKey));
    for (const a of sourceArtworks) {
      if (!seen.has(a.itemKey)) ordered.push(a);
    }
    return ordered;
  }, [pub, sourceArtworks]);

  function patchPub(updater) {
    setPub((old) => (typeof updater === 'function' ? updater(old) : { ...old, ...updater }));
    setDirty(true);
    setSaveMessage('');
  }

  function updateActivePage(changes) {
    patchPub((old) => {
      const pages = [...old.pages];
      const current = pages[selectedIndex];
      if (!current) return old;
      pages[selectedIndex] = { ...current, ...changes };
      return { ...old, pages };
    });
  }

  function updateActivePageStyle(changes) {
    patchPub((old) => {
      const pages = [...old.pages];
      const current = pages[selectedIndex];
      if (!current) return old;
      pages[selectedIndex] = {
        ...current,
        styleOverrides: { ...(current.styleOverrides || {}), ...changes },
      };
      return { ...old, pages };
    });
  }

  function movePage(from, delta) {
    const to = from + delta;
    if (!pub || to < 0 || to >= pub.pages.length) return;
    patchPub((old) => {
      const pages = [...old.pages];
      const [item] = pages.splice(from, 1);
      pages.splice(to, 0, item);
      return { ...old, pages };
    });
    setSelectedIndex(to);
  }

  function removePage(idx) {
    if (!pub || pub.pages.length <= 1) return;
    patchPub((old) => ({
      ...old,
      pages: old.pages.filter((_, i) => i !== idx),
    }));
    setSelectedIndex((cur) => Math.max(0, Math.min(cur, pub.pages.length - 2)));
  }

  function addPage(type) {
    const blank = createBlankPage(type);
    patchPub((old) => ({
      ...old,
      pages: [...old.pages, blank],
    }));
    setSelectedIndex(pub.pages.length);
  }

  function toggleArtworkIncluded(itemKey) {
    patchPub((old) => {
      const list = old.includedItemKeys || [];
      const next = list.includes(itemKey)
        ? list.filter((k) => k !== itemKey)
        : [...list, itemKey];
      return { ...old, includedItemKeys: next };
    });
  }

  function reorderIncludedArtwork(itemKey, delta) {
    patchPub((old) => {
      const list = [...(old.includedItemKeys || [])];
      const idx = list.indexOf(itemKey);
      const nextIdx = idx + delta;
      if (idx === -1 || nextIdx < 0 || nextIdx >= list.length) return old;
      const [moved] = list.splice(idx, 1);
      list.splice(nextIdx, 0, moved);
      return { ...old, includedItemKeys: list };
    });
  }

  async function applyAutoCompose(nextTemplateId) {
    if (!pub || recomposing) return;
    const tplId = nextTemplateId || pub.template;
    setRecomposing(true);
    setSaveError('');
    setSaveMessage('');
    try {
      const res = await recomposePublication(pub._id, {
        template: tplId,
        includedItemKeys: pub.includedItemKeys,
      });
      setPub((old) => ({ ...old, ...res.publication }));
      if (res.sourceArtworks?.length) setSourceArtworks(res.sourceArtworks);
      if (res.sourceComments) setSourceComments(res.sourceComments);
      setDirty(false);
      setSelectedIndex(0);
      setSaveMessage('All pages recomposed with clean titles and verified art-historical essays.');
    } catch {
      const includedSet = new Set(pub.includedItemKeys || []);
      const selectedWorks = orderedSourceArtworks.filter((a) => includedSet.has(a.itemKey));
      const pages = autoComposePages({
        title: pub.title,
        subtitle: pub.subtitle,
        issueNumber: pub.issueNumber,
        publicationDate: pub.publicationDate,
        editorName: pub.editorName,
        editorNote: pub.editorNote,
        coverItemKey: pub.coverItemKey,
        template: tplId,
        artworks: selectedWorks,
        comments: sourceComments,
      });
      patchPub((old) => ({ ...old, pages }));
      setSelectedIndex(0);
      setSaveMessage('Pages auto-composed from your selected artworks.');
    } finally {
      setRecomposing(false);
    }
  }

  function switchTemplate(tplId) {
    const preset = EDITORIAL_TEMPLATES[tplId];
    if (!preset) return;
    patchPub((old) => ({
      ...old,
      template: tplId,
      typography: { ...preset.typography },
      palette: { ...preset.palette },
      printSpec: { ...preset.printSpec },
    }));
  }

  async function saveChanges(overrides = {}) {
    if (!pub) return;
    setSaving(true);
    setSaveError('');
    setSaveMessage('');
    try {
      const payload = {
        title: pub.title,
        subtitle: pub.subtitle,
        issueNumber: pub.issueNumber,
        publicationDate: pub.publicationDate,
        editorName: pub.editorName,
        editorNote: pub.editorNote,
        coverImageUrl: pub.coverImageUrl,
        coverImageUrlLarge: pub.coverImageUrlLarge,
        coverItemKey: pub.coverItemKey,
        template: pub.template,
        typography: pub.typography,
        palette: pub.palette,
        printSpec: pub.printSpec,
        includedItemKeys: pub.includedItemKeys,
        pages: pub.pages,
        status: overrides.status ?? pub.status,
        visibility: overrides.visibility ?? pub.visibility,
      };
      const saved = await updatePublication(pub._id, payload);
      setPub((old) => ({ ...old, ...saved }));
      setDirty(false);
      setSaveMessage(
        overrides.status === 'published'
          ? 'Edition published.'
          : overrides.status === 'draft'
            ? 'Moved back to draft.'
            : 'All changes saved.'
      );
    } catch (err) {
      setSaveError(getApiError(err, 'Could not save publication.').message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRunAssistant() {
    if (!pub) return;
    setAssistBusy(true);
    setAssistError('');
    try {
      const activePage = pub.pages[selectedIndex];
      const itemKey = activePage?.artworkMeta?.itemKey || pub.includedItemKeys?.[0] || '';
      const res = await assistPublication(pub._id, {
        mode: assistMode,
        itemKey,
        tone: assistTone,
      });
      setAssistResult(res);
    } catch (err) {
      setAssistError(getApiError(err, 'Could not generate editorial draft.').message);
    } finally {
      setAssistBusy(false);
    }
  }

  function insertAssistantDraft() {
    if (!assistResult) return;
    updateActivePage({
      body: assistResult.draft,
      ...(assistResult.heading && !pub.pages[selectedIndex]?.heading
        ? { heading: assistResult.heading }
        : {}),
    });
  }

  async function handleDelete() {
    if (!pub) return;
    setDeleting(true);
    try {
      await deletePublication(pub._id);
      navigate('/me', { replace: true });
    } catch (err) {
      setSaveError(getApiError(err, 'Could not delete publication.').message);
      setDeleting(false);
      setDeleteOpen(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-16">
        <Spinner label="Opening Editorial Publishing Studio…" />
      </main>
    );
  }
  if (error || !pub) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <ErrorMessage message={error || 'Publication not found.'} />
      </main>
    );
  }

  const activePage = pub.pages[selectedIndex] || pub.pages[0];
  const spreadPartner =
    stageMode === 'spread' && selectedIndex > 0
      ? selectedIndex % 2 === 1
        ? pub.pages[selectedIndex + 1]
        : pub.pages[selectedIndex - 1]
      : null;

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6">
      {/* Top Studio Command Bar */}
      <header className="sticky top-15 z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-ink/12 bg-ivory/95 px-4 py-3 backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-medium tracking-[0.26em] text-antique-gold uppercase">
              Editorial Studio
            </span>
            <span className="rounded-full border border-ink/20 bg-sand/60 px-2.5 py-0.5 text-[11px] font-medium text-ink">
              {pub.status === 'published' ? 'Published' : 'Draft'}
            </span>
            <span className="rounded-full border border-ink/15 px-2.5 py-0.5 text-[11px] text-ink-soft">
              {pub.visibility === 'public' ? 'Public on profile' : 'Private'}
            </span>
            {dirty && <span className="text-xs text-antique-gold">Unsaved changes</span>}
          </div>
          <h1 className="mt-0.5 truncate font-serif text-xl text-ink sm:text-2xl">{pub.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setFlipbookOpen(true)}>
            Flipbook
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setExportOpen(true)}>
            Export PDF
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={saving}
            onClick={() => saveChanges()}
          >
            Save
          </Button>
          {pub.status === 'published' ? (
            <>
              <Button variant="ghost" size="sm" to={`/publications/${pub._id}`}>
                Open Reader
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={saving}
                onClick={() => saveChanges({ status: 'draft' })}
              >
                Unpublish
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              disabled={saving}
              onClick={() => saveChanges({ status: 'published', visibility: 'public' })}
            >
              Publish Edition
            </Button>
          )}
        </div>
      </header>

      {saveMessage && (
        <p role="status" className="mt-3 text-xs font-medium text-olive">
          {saveMessage}
        </p>
      )}
      <ErrorMessage message={saveError} className="mt-3" />

      {/* 3-Pane Editorial Studio Workspace */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[270px_minmax(0,1fr)_330px] lg:items-start">
        {/* LEFT RAIL: Pages / Artworks / Issue */}
        <aside className="rounded-2xl border border-ink/12 bg-ivory/92 p-4 shadow-xs">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-sand/55 p-1 text-xs font-medium">
            {[
              { id: 'pages', label: 'Pages' },
              { id: 'artworks', label: 'Artworks' },
              { id: 'issue', label: 'Issue' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`rounded-lg py-1.5 transition-colors ${
                  leftTab === t.id ? 'bg-ivory text-ink shadow-xs' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {leftTab === 'pages' && (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1 text-xs"
                  onClick={() => addPage('plate-editorial')}
                >
                  + Plate
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1 text-xs"
                  onClick={() => addPage('quote')}
                >
                  + Quote
                </Button>
              </div>
              <Button
                size="sm"
                variant="ghost"
                loading={recomposing}
                className="w-full border border-ink/15 text-xs"
                onClick={() => applyAutoCompose()}
              >
                Auto-Compose All Pages
              </Button>

              <ul className="max-h-[62vh] space-y-2.5 overflow-y-auto pr-1">
                {pub.pages.map((p, idx) => {
                  const selected = idx === selectedIndex;
                  return (
                    <li
                      key={p.id}
                      className={`rounded-xl border p-2 transition-all ${
                        selected
                          ? 'border-ink bg-sand/45 ring-1 ring-ink'
                          : 'border-ink/12 bg-cream/60 hover:border-ink/30'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className="flex w-full items-center gap-2.5 text-left"
                      >
                        <div className="w-12 shrink-0 overflow-hidden rounded border border-ink/15 shadow-xs">
                          <EditorialPageCanvas page={p} pageNumber={idx + 1} publication={pub} compact />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] tracking-[0.18em] text-ink-soft uppercase">
                            {String(idx + 1).padStart(2, '0')} · {PAGE_TYPE_LABELS[p.type] || p.type}
                          </p>
                          <p className="mt-0.5 truncate font-serif text-sm text-ink">
                            {p.heading || p.quote || 'Untitled'}
                          </p>
                        </div>
                      </button>
                      {selected && (
                        <div className="mt-2 flex items-center justify-between border-t border-ink/10 pt-1.5 text-[11px]">
                          <div className="flex gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePage(idx, -1)}
                              className="rounded px-1.5 py-0.5 text-ink-soft hover:bg-sand disabled:opacity-35"
                            >
                              Up
                            </button>
                            <button
                              type="button"
                              disabled={idx === pub.pages.length - 1}
                              onClick={() => movePage(idx, 1)}
                              className="rounded px-1.5 py-0.5 text-ink-soft hover:bg-sand disabled:opacity-35"
                            >
                              Down
                            </button>
                          </div>
                          {pub.pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePage(idx)}
                              className="rounded px-1.5 py-0.5 text-terracotta hover:bg-terracotta/10"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {leftTab === 'artworks' && (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-ink-soft">
                Select which artworks from your exhibition appear in this issue and adjust their
                order.
              </p>
              <Button
                size="sm"
                variant="secondary"
                loading={recomposing}
                className="w-full"
                onClick={() => applyAutoCompose()}
              >
                Re-compose Pages with Selection
              </Button>
              <ul className="max-h-[58vh] space-y-2 overflow-y-auto pr-1">
                {orderedSourceArtworks.map((work) => {
                  const included = (pub.includedItemKeys || []).includes(work.itemKey);
                  const orderIdx = (pub.includedItemKeys || []).indexOf(work.itemKey);
                  return (
                    <li
                      key={work.itemKey}
                      className={`flex items-center gap-2.5 rounded-xl border p-2 ${
                        included
                          ? 'border-ink/20 bg-cream/80'
                          : 'border-ink/10 bg-sand/25 opacity-60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={included}
                        aria-label={`Include ${work.title}`}
                        onChange={() => toggleArtworkIncluded(work.itemKey)}
                        className="accent-ink"
                      />
                      <img
                        src={apiAssetUrl(work.imageUrl)}
                        alt=""
                        className="size-10 shrink-0 rounded object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-ink">{work.title}</p>
                        <p className="truncate text-[11px] text-ink-soft">
                          {work.artist || 'Unknown'}
                        </p>
                      </div>
                      {included && (
                        <div className="flex flex-col text-[10px]">
                          <button
                            type="button"
                            disabled={orderIdx <= 0}
                            onClick={() => reorderIncludedArtwork(work.itemKey, -1)}
                            className="px-1 text-ink-soft hover:text-ink disabled:opacity-30"
                            aria-label="Move up"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            disabled={orderIdx >= (pub.includedItemKeys?.length || 0) - 1}
                            onClick={() => reorderIncludedArtwork(work.itemKey, 1)}
                            className="px-1 text-ink-soft hover:text-ink disabled:opacity-30"
                            aria-label="Move down"
                          >
                            ▼
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {leftTab === 'issue' && (
            <div className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="mb-1 block font-medium text-ink">Publication title</label>
                <input
                  type="text"
                  value={pub.title}
                  maxLength={120}
                  onChange={(e) => patchPub({ title: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-sm text-ink"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-ink">Subtitle</label>
                <input
                  type="text"
                  value={pub.subtitle || ''}
                  maxLength={200}
                  onChange={(e) => patchPub({ subtitle: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-sm text-ink"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-ink">Issue No.</label>
                  <input
                    type="text"
                    value={pub.issueNumber || ''}
                    maxLength={40}
                    onChange={(e) => patchPub({ issueNumber: e.target.value })}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-ink">Date</label>
                  <input
                    type="text"
                    value={pub.publicationDate || ''}
                    maxLength={60}
                    onChange={(e) => patchPub({ publicationDate: e.target.value })}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-ink">Editor</label>
                <input
                  type="text"
                  value={pub.editorName || ''}
                  maxLength={80}
                  onChange={(e) => patchPub({ editorName: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-sm text-ink"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-ink">Cover plate</label>
                <select
                  value={pub.coverItemKey || ''}
                  onChange={(e) => {
                    const chosen = sourceArtworks.find((a) => a.itemKey === e.target.value);
                    if (!chosen) return;
                    patchPub((old) => {
                      const pages = [...old.pages];
                      if (pages[0]?.type === 'cover') {
                        pages[0] = {
                          ...pages[0],
                          imageUrl: chosen.imageUrl,
                          imageUrlLarge: chosen.imageUrlLarge,
                        };
                      }
                      return {
                        ...old,
                        coverItemKey: chosen.itemKey,
                        coverImageUrl: chosen.imageUrl,
                        coverImageUrlLarge: chosen.imageUrlLarge,
                        pages,
                      };
                    });
                  }}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                >
                  {sourceArtworks.map((a) => (
                    <option key={a.itemKey} value={a.itemKey}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-ink">Visibility</label>
                <select
                  value={pub.visibility}
                  onChange={(e) => patchPub({ visibility: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                >
                  <option value="public">Public (shown on curator profile)</option>
                  <option value="private">Private (only visible to you)</option>
                </select>
              </div>
              <div className="border-t border-ink/10 pt-3">
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  onClick={() => setDeleteOpen(true)}
                >
                  Delete Publication
                </Button>
              </div>
            </div>
          )}
        </aside>

        {/* CENTER STAGE: Live Editorial Preview */}
        <section className="flex flex-col items-center">
          <div className="mb-3 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStageMode('single')}
                className={`rounded-full px-3 py-1 font-medium ${
                  stageMode === 'single'
                    ? 'bg-ink text-ivory'
                    : 'border border-ink/15 bg-ivory/80 text-ink-soft hover:text-ink'
                }`}
              >
                Single Page
              </button>
              <button
                type="button"
                onClick={() => setStageMode('spread')}
                className={`rounded-full px-3 py-1 font-medium ${
                  stageMode === 'spread'
                    ? 'bg-ink text-ivory'
                    : 'border border-ink/15 bg-ivory/80 text-ink-soft hover:text-ink'
                }`}
              >
                Double Spread
              </button>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-ink-soft">
              <input
                type="checkbox"
                checked={showPrintGuides}
                onChange={(e) => setShowPrintGuides(e.target.checked)}
                className="accent-ink"
              />
              Show bleed &amp; margin guides
            </label>
          </div>

          <div
            className={`w-full ${
              stageMode === 'spread' && spreadPartner ? 'max-w-4xl' : 'max-w-[560px]'
            }`}
          >
            {stageMode === 'spread' && spreadPartner ? (
              <div className="grid grid-cols-2 overflow-hidden rounded-md shadow-[0_24px_60px_-20px_rgba(20,18,16,0.35)]">
                {selectedIndex % 2 === 1 ? (
                  <>
                    <EditorialPageCanvas
                      page={activePage}
                      pageNumber={selectedIndex + 1}
                      publication={pub}
                      showPrintGuides={showPrintGuides}
                    />
                    <EditorialPageCanvas
                      page={spreadPartner}
                      pageNumber={selectedIndex + 2}
                      publication={pub}
                      showPrintGuides={showPrintGuides}
                    />
                  </>
                ) : (
                  <>
                    <EditorialPageCanvas
                      page={spreadPartner}
                      pageNumber={selectedIndex}
                      publication={pub}
                      showPrintGuides={showPrintGuides}
                    />
                    <EditorialPageCanvas
                      page={activePage}
                      pageNumber={selectedIndex + 1}
                      publication={pub}
                      showPrintGuides={showPrintGuides}
                    />
                  </>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-md shadow-[0_24px_60px_-20px_rgba(20,18,16,0.35)]">
                <EditorialPageCanvas
                  page={activePage}
                  pageNumber={selectedIndex + 1}
                  publication={pub}
                  showPrintGuides={showPrintGuides}
                />
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-3 text-xs text-ink-soft">
            <Button
              variant="ghost"
              size="sm"
              disabled={selectedIndex === 0}
              onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
            >
              ← Prev page
            </Button>
            <span>
              Page {selectedIndex + 1} of {pub.pages.length}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={selectedIndex >= pub.pages.length - 1}
              onClick={() => setSelectedIndex((i) => Math.min(pub.pages.length - 1, i + 1))}
            >
              Next page →
            </Button>
          </div>
        </section>

        {/* RIGHT INSPECTOR: Page Content / Design & Print / Grounded Assistant */}
        <aside className="rounded-2xl border border-ink/12 bg-ivory/92 p-4 shadow-xs">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-sand/55 p-1 text-xs font-medium">
            {[
              { id: 'page', label: 'Page' },
              { id: 'design', label: 'Design' },
              { id: 'assistant', label: 'Assistant' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setRightTab(t.id)}
                className={`rounded-lg py-1.5 transition-colors ${
                  rightTab === t.id ? 'bg-ivory text-ink shadow-xs' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {rightTab === 'page' && activePage && (
            <div className="mt-4 max-h-[68vh] space-y-3 overflow-y-auto pr-1 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-ink">Layout</label>
                  <select
                    value={activePage.layout || 'asymmetric-left'}
                    onChange={(e) => updateActivePage({ layout: e.target.value })}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    {PAGE_LAYOUT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-ink">Alignment</label>
                  <select
                    value={activePage.styleOverrides?.textAlign || ''}
                    onChange={(e) => updateActivePageStyle({ textAlign: e.target.value })}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="">Default</option>
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-ink">Eyebrow / Kicker</label>
                <input
                  type="text"
                  value={activePage.kicker || ''}
                  onChange={(e) => updateActivePage({ kicker: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-ink">Heading</label>
                <input
                  type="text"
                  value={activePage.heading || ''}
                  onChange={(e) => updateActivePage({ heading: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-sm text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-ink">Subheading / Credit</label>
                <input
                  type="text"
                  value={activePage.subheading || ''}
                  onChange={(e) => updateActivePage({ subheading: e.target.value })}
                  className="w-full rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-ink">Body copy</label>
                <textarea
                  rows={5}
                  value={activePage.body || ''}
                  onChange={(e) => updateActivePage({ body: e.target.value })}
                  className="w-full resize-y rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs leading-relaxed text-ink"
                />
              </div>

              <div>
                <label className="mb-1 block font-medium text-ink">Pull quote</label>
                <textarea
                  rows={2}
                  value={activePage.quote || ''}
                  onChange={(e) => updateActivePage({ quote: e.target.value })}
                  className="w-full resize-y rounded-lg border border-ink/20 bg-cream px-2.5 py-1.5 text-xs text-ink"
                />
              </div>

              {sourceArtworks.length > 0 && (
                <div>
                  <label className="mb-1 block font-medium text-ink">Page artwork plate</label>
                  <select
                    value={activePage.artworkMeta?.itemKey || ''}
                    onChange={(e) => {
                      const w = sourceArtworks.find((a) => a.itemKey === e.target.value);
                      if (!w) {
                        updateActivePage({ imageUrl: '', imageUrlLarge: '', artworkMeta: null });
                        return;
                      }
                      updateActivePage({
                        imageUrl: w.imageUrl,
                        imageUrlLarge: w.imageUrlLarge,
                        artworkMeta: {
                          itemKey: w.itemKey,
                          title: w.title,
                          artist: w.artist,
                          date: w.date,
                          medium: w.medium,
                          culture: w.culture,
                          department: w.department,
                          wallText: w.wallText,
                        },
                      });
                    }}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="">None</option>
                    {sourceArtworks.map((a) => (
                      <option key={a.itemKey} value={a.itemKey}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="border-t border-ink/10 pt-3">
                <p className="mb-2 font-medium text-ink">Page color overrides</p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-ink-soft">Paper</span>
                    <input
                      type="color"
                      value={activePage.styleOverrides?.background || pub.palette.paper}
                      onChange={(e) => updateActivePageStyle({ background: e.target.value })}
                      className="mt-1 h-7 w-full cursor-pointer rounded border border-ink/20"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-ink-soft">Ink</span>
                    <input
                      type="color"
                      value={activePage.styleOverrides?.textColor || pub.palette.ink}
                      onChange={(e) => updateActivePageStyle({ textColor: e.target.value })}
                      className="mt-1 h-7 w-full cursor-pointer rounded border border-ink/20"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-ink-soft">Accent</span>
                    <input
                      type="color"
                      value={activePage.styleOverrides?.accentColor || pub.palette.accent}
                      onChange={(e) => updateActivePageStyle({ accentColor: e.target.value })}
                      className="mt-1 h-7 w-full cursor-pointer rounded border border-ink/20"
                    />
                  </label>
                </div>
                {(activePage.styleOverrides?.background ||
                  activePage.styleOverrides?.textColor ||
                  activePage.styleOverrides?.accentColor) && (
                  <button
                    type="button"
                    onClick={() =>
                      updateActivePageStyle({ background: '', textColor: '', accentColor: '' })
                    }
                    className="mt-2 text-[11px] text-ink-soft underline hover:text-ink"
                  >
                    Reset page colors to template
                  </button>
                )}
              </div>
            </div>
          )}

          {rightTab === 'design' && (
            <div className="mt-4 max-h-[68vh] space-y-4 overflow-y-auto pr-1 text-xs">
              <div>
                <p className="mb-1.5 font-medium text-ink">Publication template</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {TEMPLATE_LIST.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => switchTemplate(tpl.id)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                        pub.template === tpl.id
                          ? 'border-ink bg-sand/60 font-medium text-ink'
                          : 'border-ink/15 bg-cream/60 text-ink-soft hover:text-ink'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-ink">Heading font</label>
                  <select
                    value={pub.typography?.headingFont || 'playfair'}
                    onChange={(e) =>
                      patchPub((old) => ({
                        ...old,
                        typography: { ...old.typography, headingFont: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    {Object.entries(HEADING_FONTS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-ink">Body font</label>
                  <select
                    value={pub.typography?.bodyFont || 'inter'}
                    onChange={(e) =>
                      patchPub((old) => ({
                        ...old,
                        typography: { ...old.typography, bodyFont: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    {Object.entries(BODY_FONTS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-medium text-ink">Issue palette</p>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    ['paper', 'Paper'],
                    ['ink', 'Ink'],
                    ['accent', 'Accent'],
                    ['muted', 'Muted'],
                  ].map(([key, label]) => (
                    <label key={key} className="block">
                      <span className="text-[10px] text-ink-soft">{label}</span>
                      <input
                        type="color"
                        value={pub.palette?.[key] || '#141210'}
                        onChange={(e) =>
                          patchPub((old) => ({
                            ...old,
                            palette: { ...old.palette, [key]: e.target.value },
                          }))
                        }
                        className="mt-1 h-7 w-full cursor-pointer rounded border border-ink/20"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 border-t border-ink/10 pt-3">
                <p className="font-medium text-ink">Print production specs</p>
                <div>
                  <label className="mb-1 block text-[11px] text-ink-soft">Trim page size</label>
                  <select
                    value={pub.printSpec?.pageSize || 'ArtBook'}
                    onChange={(e) =>
                      patchPub((old) => ({
                        ...old,
                        printSpec: { ...old.printSpec, pageSize: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    {Object.entries(PRINT_PAGE_DIMENSIONS_MM).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-ink-soft">Bleed</label>
                    <select
                      value={pub.printSpec?.bleedMm ?? 3}
                      onChange={(e) =>
                        patchPub((old) => ({
                          ...old,
                          printSpec: { ...old.printSpec, bleedMm: Number(e.target.value) },
                        }))
                      }
                      className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                    >
                      <option value={0}>0 mm (None)</option>
                      <option value={3}>3 mm (Standard)</option>
                      <option value={5}>5 mm (Heavy Stock)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-ink-soft">Safe margin</label>
                    <select
                      value={pub.printSpec?.marginMm ?? 18}
                      onChange={(e) =>
                        patchPub((old) => ({
                          ...old,
                          printSpec: { ...old.printSpec, marginMm: Number(e.target.value) },
                        }))
                      }
                      className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                    >
                      <option value={12}>12 mm</option>
                      <option value={16}>16 mm</option>
                      <option value={18}>18 mm</option>
                      <option value={22}>22 mm</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-ink-soft">Color profile</label>
                  <select
                    value={pub.printSpec?.colorProfile || 'CMYK-FOGRA39'}
                    onChange={(e) =>
                      patchPub((old) => ({
                        ...old,
                        printSpec: { ...old.printSpec, colorProfile: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="CMYK-FOGRA39">CMYK · Coated FOGRA39 (Europe)</option>
                    <option value="CMYK-SWOP">CMYK · US Web Coated SWOP</option>
                    <option value="sRGB-Digital">sRGB · Digital Screen</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-1 text-ink">
                  <input
                    type="checkbox"
                    checked={pub.printSpec?.cropMarks !== false}
                    onChange={(e) =>
                      patchPub((old) => ({
                        ...old,
                        printSpec: { ...old.printSpec, cropMarks: e.target.checked },
                      }))
                    }
                    className="accent-ink"
                  />
                  Include corner crop marks &amp; press slug
                </label>
              </div>
            </div>
          )}

          {rightTab === 'assistant' && (
            <div className="mt-4 space-y-3.5 text-xs">
              <p className="leading-relaxed text-ink-soft">
                Drafts opening essays, plate descriptions, and curatorial assessments strictly from
                your exhibition’s verified artwork records and wall notes — never inventing
                unverified historical claims.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-medium text-ink">Section</label>
                  <select
                    value={assistMode}
                    onChange={(e) => setAssistMode(e.target.value)}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="foreword">Opening Foreword</option>
                    <option value="artwork_essay">Artwork Plate Essay</option>
                    <option value="curatorial_review">Curatorial Review</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-ink">Voice</label>
                  <select
                    value={assistTone}
                    onChange={(e) => setAssistTone(e.target.value)}
                    className="w-full rounded-lg border border-ink/20 bg-cream px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="editorial">Editorial (Vogue / Kinfolk)</option>
                    <option value="scholarly">Scholarly Catalogue</option>
                    <option value="minimal">Minimalist</option>
                  </select>
                </div>
              </div>

              <Button
                size="sm"
                className="w-full"
                loading={assistBusy}
                onClick={handleRunAssistant}
              >
                Draft Grounded Text
              </Button>

              <ErrorMessage message={assistError} />

              {assistResult && (
                <div className="space-y-3 rounded-xl border border-ink/15 bg-cream/85 p-3">
                  <p className="whitespace-pre-line text-xs leading-relaxed text-ink">
                    {assistResult.draft}
                  </p>
                  <Button size="sm" variant="secondary" className="w-full" onClick={insertAssistantDraft}>
                    Insert into Page {selectedIndex + 1}
                  </Button>
                  {assistResult.groundedFacts?.length > 0 && (
                    <div className="border-t border-ink/10 pt-2">
                      <p className="text-[10px] font-medium tracking-[0.18em] text-ink-soft uppercase">
                        Verified Source Facts Used
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-ink-soft">
                        {assistResult.groundedFacts.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Interactive Flipbook Preview Modal */}
      <Modal
        open={flipbookOpen}
        onClose={() => setFlipbookOpen(false)}
        title={`${pub.title} — Interactive Flipbook`}
        fullScreen
      >
        <div className="mx-auto max-w-6xl py-4">
          <EditorialFlipbook publication={pub} onClose={() => setFlipbookOpen(false)} />
        </div>
      </Modal>

      {/* Real Digital & Print PDF Export Modal */}
      <PdfExportModal open={exportOpen} onClose={() => setExportOpen(false)} publication={pub} />

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete this publication?"
      >
        <p className="text-sm text-ink-soft">
          “{pub.title}” will be permanently deleted. Your original 3D exhibition will remain
          untouched.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete Publication
          </Button>
        </div>
      </Modal>

      {pub.exhibition?._id && (
        <div className="mt-8 border-t border-ink/10 pt-4 text-xs text-ink-soft">
          Source exhibition:{' '}
          <Link
            to={`/exhibitions/${pub.exhibition._id}`}
            className="font-medium text-ink underline decoration-antique-gold underline-offset-4"
          >
            {pub.exhibition.title}
          </Link>
        </div>
      )}
    </main>
  );
}

export default function EditorialStudioPage() {
  const { publicationId, exhibitionId } = useParams();
  if (publicationId) return <StudioWorkspace publicationId={publicationId} />;
  return <StartFromExhibition exhibitionId={exhibitionId} />;
}
