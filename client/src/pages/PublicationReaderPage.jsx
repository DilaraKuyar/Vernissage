// Public / Owner Reading Room for a Vernissage Editorial Publication (/publications/:id).
// Presents the interactive 3D Flipbook, Digital & Print-Ready PDF export, and link to the 3D exhibition.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getApiError } from '../api/http.js';
import { getPublication } from '../api/publications.js';
import EditorialFlipbook from '../components/editorial/EditorialFlipbook.jsx';
import PdfExportModal from '../components/editorial/PdfExportModal.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorMessage from '../components/ui/ErrorMessage.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { curatorPath } from '../utils/paths.js';
import NotFoundPage from './NotFoundPage.jsx';

export default function PublicationReaderPage() {
  const { id } = useParams();
  const [pub, setPub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [exportOpen, setExportOpen] = useState(false);

  useDocumentTitle(pub ? `${pub.title} · Publication` : 'Publication');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setError('');
    getPublication(id, { signal: controller.signal })
      .then((res) => setPub(res.publication))
      .catch((err) => {
        if (controller.signal.aborted) return;
        const apiErr = getApiError(err);
        if (apiErr.status === 404) setNotFound(true);
        else setError(apiErr.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  if (notFound) {
    return (
      <NotFoundPage
        title="Publication not found"
        documentTitle="Publication not found"
        message="This publication may be a private draft or no longer exists."
      />
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
      {loading ? (
        <Spinner label="Opening publication…" />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : (
        pub && (
          <>
            <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/10 pb-6">
              <div>
                <p className="text-xs font-medium tracking-[0.26em] text-antique-gold uppercase">
                  {[pub.issueNumber, pub.publicationDate].filter(Boolean).join(' · ')}
                </p>
                <h1 className="mt-2 font-serif text-4xl font-normal text-ink sm:text-5xl">
                  {pub.title}
                </h1>
                {pub.subtitle && <p className="mt-2 max-w-2xl text-ink-soft">{pub.subtitle}</p>}
                <p className="mt-2 text-xs text-ink-soft">
                  Edited by{' '}
                  {pub.owner?.username ? (
                    <Link
                      to={curatorPath(pub.owner.username)}
                      className="font-medium text-ink underline decoration-antique-gold underline-offset-4"
                    >
                      {pub.editorName || pub.owner.username}
                    </Link>
                  ) : (
                    pub.editorName || 'Curator'
                  )}
                  {pub.exhibition?._id && (
                    <>
                      <span aria-hidden="true"> · </span>
                      Companion to{' '}
                      <Link
                        to={`/exhibitions/${pub.exhibition._id}`}
                        className="font-medium text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-antique-gold"
                      >
                        {pub.exhibition.title}
                      </Link>
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setExportOpen(true)}>
                  Export PDF
                </Button>
                {pub.canEdit && (
                  <Button size="sm" to={`/studio/${pub._id}`}>
                    Edit in Studio
                  </Button>
                )}
              </div>
            </header>

            <section className="mt-10" aria-label="Interactive publication reader">
              <EditorialFlipbook publication={pub} />
            </section>

            <PdfExportModal open={exportOpen} onClose={() => setExportOpen(false)} publication={pub} />
          </>
        )
      )}
    </main>
  );
}
