import React, { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { PDFDocument, degrees } from 'pdf-lib';
import { FaTrash, FaRedo, FaDownload, FaFilePdf } from 'react-icons/fa';

pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.mjs`;

import './vintage.css';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// ---- Tipos ----
interface PageInfo {
  pageNumber: number;
  rotation: number;
  isDeleted: boolean;
}

type DocOptionValue =
  | '_carnet'
  | '_nacimiento'
  | '_seguro'
  | '_ant_pol'
  | '_ant_jud'
  | '_no_vio_muj'
  | '_contrato'
  | '_curi_UCB'
  | '_contrato_confidencialidad'
  | '_evaluacion_desempeño'
  | '_examen_preocupacional'
  | 'manual';

interface SplitGroup {
  id: string;
  // Rango
  rangeStart: number;
  rangeEnd: number;
  // Naming por rango
  docOption: DocOptionValue;
  manualSuffix: string; // solo se usa cuando docOption === 'manual'
}

const DOC_OPTIONS: { value: DocOptionValue; label: string }[] = [
  { value: '_carnet', label: '_carnet' },
  { value: '_nacimiento', label: '_nacimiento' },
  { value: '_seguro', label: '_seguro' },
  { value: '_ant_pol', label: '_ant_pol' },
  { value: '_ant_jud', label: '_ant_jud' },
  { value: '_no_vio_muj', label: '_no_vio_muj' },
  { value: '_contrato', label: '_contrato' },
  { value: '_curi_UCB', label: '_curi_UCB' },
  { value: '_contrato_confidencialidad', label: '_contrato_confidencialidad' },
  { value: '_evaluacion_desempeño', label: '_evaluacion_desempeño' },
  { value: '_examen_preocupacional', label: '_examen_preocupacional' },
  { value: 'manual', label: 'Escribir manualmente' },
];

function App() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pagesInfo, setPagesInfo] = useState<PageInfo[]>([]);
  const [splitGroups, setSplitGroups] = useState<SplitGroup[]>([]);
  const [carnetPrefix, setCarnetPrefix] = useState<string>(''); // <-- prefijo global

  // 1) Subir PDF
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      setPdfFile(file);
      setSplitGroups([]);
    } else {
      alert('Por favor, sube un archivo PDF.');
      setPdfFile(null);
      setPagesInfo([]);
    }
  };

  // Carga del documento
  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    const initialPages: PageInfo[] = Array.from({ length: numPages }, (_, i) => ({
      pageNumber: i + 1,
      rotation: 0,
      isDeleted: false,
    }));
    setPagesInfo(initialPages);
  };

  // 2) Acciones de página
  const handleRotate = (pageNumber: number) => {
    setPagesInfo((prev) =>
      prev.map((p) =>
        p.pageNumber === pageNumber ? { ...p, rotation: (p.rotation + 90) % 360 } : p
      )
    );
  };
  const handleDelete = (pageNumber: number) => {
    setPagesInfo((prev) =>
      prev.map((p) =>
        p.pageNumber === pageNumber ? { ...p, isDeleted: !p.isDeleted } : p
      )
    );
  };

  // 3) Añadir grupo/rango
  const handleAddSplitGroup = () => {
    const newGroup: SplitGroup = {
      id: `group-${Date.now()}`,
      rangeStart: 1,
      rangeEnd: numPages > 0 ? numPages : 1,
      docOption: '_carnet',
      manualSuffix: '',
    };
    setSplitGroups((prev) => [...prev, newGroup]);
  };

  // 4) Editar grupo (rangos / opción / manual)
  const updateGroup = (
    id: string,
    field: keyof SplitGroup,
    value: string | number
  ) => {
    setSplitGroups((prev) =>
      prev.map((g) => (g.id === id ? { ...g, [field]: value as any } : g))
    );
  };

  // Construye el nombre final para un grupo usando el carnet y la opción
  const buildGroupFileName = (group: SplitGroup): string => {
    const prefix = carnetPrefix?.trim() || '';
    let suffix = '';

    if (group.docOption === 'manual') {
      suffix = group.manualSuffix?.trim() || '';
    } else {
      suffix = group.docOption; // ya incluye el "_"
    }

    // Si el usuario escribió manualmente sin empezar con "_", no forzamos nada.
    const base = `${prefix}${suffix}`;
    // Asegurar extensión
    return base.endsWith('.pdf') ? base : `${base}.pdf`;
  };

  // 5) Descargar
  const handleDownload = async (group: SplitGroup) => {
    if (!pdfFile) return;
    const fileName = buildGroupFileName(group);
    if (!fileName || fileName === '.pdf') {
      alert('Especifica un carnet y/o nombre válido.');
      return;
    }

    try {
      const existingPdfBytes = await pdfFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(existingPdfBytes);
      const newPdfDoc = await PDFDocument.create();

      const pagesToInclude = pagesInfo.filter(
        (p) => p.pageNumber >= group.rangeStart && p.pageNumber <= group.rangeEnd && !p.isDeleted
      );
      if (!pagesToInclude.length) {
        alert('Este rango no contiene páginas válidas para exportar.');
        return;
      }

      const pageIndices = pagesToInclude.map((p) => p.pageNumber - 1);
      const copiedPages = await newPdfDoc.copyPages(pdfDoc, pageIndices);

      copiedPages.forEach((cp, i) => {
        const meta = pagesToInclude[i];
        cp.setRotation(degrees(meta.rotation));
        newPdfDoc.addPage(cp);
      });

      const pdfBytes = await newPdfDoc.save();
      const blob = new Blob([pdfBytes] as BlobPart[], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Error al crear el PDF:', e);
      alert('Error al generar el PDF. Revisa la consola.');
    }
  };

  return (
    <div className="page-bg">
      <header className="hero">
        <div className="hero-inner">
          <h1 className="hero-title">
            <span className="hero-icon"><FaFilePdf /></span>
            Editor de PDF Vintage
          </h1>
          <p className="hero-subtitle">Girar · Borrar · Dividir · Descargar</p>
        </div>
      </header>

      <div className="container">
        <div className={`layout ${pdfFile ? 'has-pdf' : ''}`}>
          {/* Panel izquierdo */}
          <aside className="left-panel card">
            <section className="uploader-section">
              <h2 className="section-title">1. Sube tu archivo</h2>
              <input
                type="file"
                accept="application/pdf"
                onChange={handleFileChange}
                className="input-field full"
              />
            </section>

            {pdfFile && (
              <section className="ranges-section">
                <h2 className="section-title">3. Define y descarga</h2>

                {/* Carnet global */}
                <label className="field">
                  <span>Carnet (prefijo para todos los PDF)</span>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Ej. 9994931"
                    value={carnetPrefix}
                    onChange={(e) => setCarnetPrefix(e.target.value)}
                  />
                </label>

                <button className="btn" onClick={handleAddSplitGroup}>+ Añadir rango</button>

                <div className="split-groups-list">
                  {splitGroups.map((group) => {
                    const previewName = buildGroupFileName(group);

                    return (
                      <div key={group.id} className="range-item">
                        {/* Tipo de documento + manual */}
                        <div className="range-row">
                          <label className="field">
                            <span>Tipo de documento</span>
                            <select
                              className="input-field"
                              value={group.docOption}
                              onChange={(e) =>
                                updateGroup(group.id, 'docOption', e.target.value)
                              }
                            >
                              {DOC_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          {group.docOption === 'manual' && (
                            <label className="field" style={{ flex: 1 }}>
                              <span>Escribir manualmente (sufijo)</span>
                              <input
                                type="text"
                                className="input-field"
                                placeholder="Ej. _contrato_extra"
                                value={group.manualSuffix}
                                onChange={(e) =>
                                  updateGroup(group.id, 'manualSuffix', e.target.value)
                                }
                              />
                            </label>
                          )}
                        </div>

                        {/* Preview del nombre final */}
                        <label className="field">
                          <span>Nombre del archivo (preview)</span>
                          <input
                            type="text"
                            className="input-field"
                            value={previewName}
                            readOnly
                          />
                        </label>

                        {/* Rango + Descargar */}
                        <div className="range-row">
                          <label className="field small">
                            <span>Inicio</span>
                            <input
                              type="number"
                              className="input-field"
                              value={group.rangeStart}
                              min={1}
                              max={numPages}
                              onChange={(e) =>
                                updateGroup(
                                  group.id,
                                  'rangeStart',
                                  parseInt(e.target.value, 10)
                                )
                              }
                            />
                          </label>
                          <span className="dash">—</span>
                          <label className="field small">
                            <span>Fin</span>
                            <input
                              type="number"
                              className="input-field"
                              value={group.rangeEnd}
                              min={1}
                              max={numPages}
                              onChange={(e) =>
                                updateGroup(
                                  group.id,
                                  'rangeEnd',
                                  parseInt(e.target.value, 10)
                                )
                              }
                            />
                          </label>

                          <button className="btn ghost" onClick={() => handleDownload(group)}>
                            <FaDownload /> Descargar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </aside>

          {/* Panel derecho */}
          {pdfFile && (
            <main className="right-panel card">
              <h2 className="section-title">2. Vista previa y rotación por página</h2>

              {/* Visor en grilla (estático, scroll interno) */}
              <div className="pdf-viewer">
                <Document file={pdfFile} onLoadSuccess={onDocumentLoadSuccess}>
                  {pagesInfo.map((pageInfo) => (
                    <div
                      key={`page-${pageInfo.pageNumber}`}
                      className="page-thumbnail"
                      style={{ opacity: pageInfo.isDeleted ? 0.4 : 1 }}
                    >
                      <div className="page-canvas-container">
                        <div className="page-canvas-wrap">
                          <Page
                            pageNumber={pageInfo.pageNumber}
                            rotate={pageInfo.rotation}
                            renderTextLayer={false}
                            renderAnnotationLayer={false}
                          />
                        </div>
                      </div>

                      <p className="page-label">Página {pageInfo.pageNumber}</p>

                      {!pageInfo.isDeleted ? (
                        <div className="page-controls">
                          <button
                            className="btn-secondary"
                            onClick={() => handleRotate(pageInfo.pageNumber)}
                            title="Girar"
                          >
                            <FaRedo />
                          </button>
                          <button
                            className="btn-secondary"
                            onClick={() => handleDelete(pageInfo.pageNumber)}
                            title="Borrar"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      ) : (
                        <button
                          className="btn-secondary"
                          onClick={() => handleDelete(pageInfo.pageNumber)}
                          style={{ width: '100%' }}
                        >
                          Deshacer borrado
                        </button>
                      )}
                    </div>
                  ))}
                </Document>
              </div>
            </main>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
