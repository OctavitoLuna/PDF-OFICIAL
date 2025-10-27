import React, { useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { PDFDocument, degrees } from 'pdf-lib';
import { FaTrash, FaRedo, FaDownload, FaFilePdf } from 'react-icons/fa';

pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.mjs`;

/* --- CAMBIO ---
   Importamos el nuevo App.css y eliminamos vintage.css
*/
import './App.css'; 
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// ---- Tipos (SIN CAMBIOS) ----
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
  rangeStart: number;
  rangeEnd: number;
  docOption: DocOptionValue;
  manualSuffix: string;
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

// ---- Lógica del Componente (SIN CAMBIOS) ----
function App() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pagesInfo, setPagesInfo] = useState<PageInfo[]>([]);
  const [splitGroups, setSplitGroups] = useState<SplitGroup[]>([]);
  const [carnetPrefix, setCarnetPrefix] = useState<string>('');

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

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    const initialPages: PageInfo[] = Array.from({ length: numPages }, (_, i) => ({
      pageNumber: i + 1,
      rotation: 0,
      isDeleted: false,
    }));
    setPagesInfo(initialPages);
  };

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

  const updateGroup = (
    id: string,
    field: keyof SplitGroup,
    value: string | number
  ) => {
    setSplitGroups((prev) =>
      prev.map((g) => (g.id === id ? { ...g, [field]: value as any } : g))
    );
  };

  const buildGroupFileName = (group: SplitGroup): string => {
    const prefix = carnetPrefix?.trim() || '';
    let suffix = '';
    if (group.docOption === 'manual') {
      suffix = group.manualSuffix?.trim() || '';
    } else {
      suffix = group.docOption;
    }
    const base = `${prefix}${suffix}`;
    return base.endsWith('.pdf') ? base : `${base}.pdf`;
  };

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

  /*
    --- NUEVA ESTRUCTURA JSX ---
    Layout de Flexbox que corrige el scroll y es responsivo.
  */
  return (
    <div className="app-layout">
      {/* 1. HEADER */}
      <header className="app-header">
        <div className="header-inner">
          <h1 className="header-title">
            <FaFilePdf />
            Editor de PDF
          </h1>
          <p className="header-subtitle">Girar · Borrar · Dividir · Descargar</p>
        </div>
      </header>

      {/* 2. CONTENEDOR PRINCIPAL (Paneles) */}
      <div className={`main-container ${pdfFile ? 'has-pdf' : ''}`}>
        
        {/* Panel izquierdo */}
        <aside className="left-panel">
          <section className="panel-section">
            <h2 className="section-title">1. Sube tu archivo</h2>
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
              className="input-field full"
            />
          </section>

          {pdfFile && (
            <section className="panel-section">
              <h2 className="section-title">3. Define y descarga</h2>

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
                            <span>Escribir manually (sufijo)</span>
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

                      <label className="field">
                        <span>Nombre del archivo (preview)</span>
                        <input
                          type="text"
                          className="input-field"
                          value={previewName}
                          readOnly
                          style={{ opacity: 0.7, fontStyle: 'italic' }}
                        />
                      </label>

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
          <main className="right-panel">
            <h2 className="section-title">2. Vista previa y rotación por página</h2>
            
            <div className="pdf-viewer-container">
              <Document
                className="pdf-viewer-grid"
                file={pdfFile}
                onLoadSuccess={onDocumentLoadSuccess}
              >
                {pagesInfo.map((pageInfo) => (
                  <div
                    key={`page-${pageInfo.pageNumber}`}
                    className="page-thumbnail"
                    style={{ opacity: pageInfo.isDeleted ? 0.4 : 1 }}
                  >
                    <div className="page-canvas-container">
                      <div className="page-canvas-wrap">
                        {/* --- CAMBIO RESPONSIVE ---
                          Quitamos el 'width={250}' para que la página
                          se adapte al tamaño definido en el CSS.
                        */}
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
                          className="btn-icon"
                          onClick={() => handleRotate(pageInfo.pageNumber)}
                          title="Girar"
                        >
                          <FaRedo />
                        </button>
                        <button
                          className="btn-icon"
                          onClick={() => handleDelete(pageInfo.pageNumber)}
                          title="Borrar"
                        >
                          <FaTrash />
                        </button>
                      </div>
                    ) : (
                      <button
                        className="btn-icon restore"
                        onClick={() => handleDelete(pageInfo.pageNumber)}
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
  );
}

export default App;