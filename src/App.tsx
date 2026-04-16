/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useMemo } from 'react';
import { 
  FileSpreadsheet, 
  Upload, 
  Database, 
  Combine, 
  CheckCircle2, 
  ArrowRight, 
  Download, 
  History,
  AlertTriangle,
  FileCode,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { DataFrame, ETLState, OperationLog } from './types';
import { DataEngine } from './lib/dataEngine';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [files, setFiles] = useState<DataFrame[]>([]);
  const [primaryKey, setPrimaryKey] = useState<string>('ID');
  const [etlState, setEtlState] = useState<ETLState>({
    isProcessing: false,
    progress: 0,
    error: null,
    result: null,
  });
  const [logs, setLogs] = useState<OperationLog[]>([]);

  const addLog = useCallback((message: string, type: OperationLog['type'] = 'info') => {
    setLogs(prev => [
      { timestamp: new Date().toLocaleTimeString(), message, type },
      ...prev.slice(0, 19)
    ]);
  }, []);

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles) return;

    addLog(`Iniciando ingestão de ${uploadedFiles.length} arquivos...`, 'info');
    
    const newFiles: DataFrame[] = [];
    for (let i = 0; i < uploadedFiles.length; i++) {
      try {
        const df = await DataEngine.ingestFile(uploadedFiles[i]);
        newFiles.push(df);
        addLog(`Arquivo carregado: ${df.name} (${df.rowCount} registros)`, 'success');
      } catch (err) {
        addLog(`Erro crítico: ${err instanceof Error ? err.message : String(err)}`, 'error');
      }
    }
    
    setFiles(prev => [...prev, ...newFiles]);
  }, [addLog]);

  const loadSamples = useCallback(() => {
    const samples = DataEngine.generateMockDatasets();
    setFiles(prev => [...prev, ...samples]);
    addLog('Datasets de demonstração carregados com sucesso.', 'success');
  }, [addLog]);

  const commonHeaders = useMemo(() => {
    if (files.length === 0) return [];
    const counts: Record<string, number> = {};
    files.forEach(df => {
      df.headers.forEach(h => {
        counts[h] = (counts[h] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .filter(([_, count]) => count > 1)
      .map(([header]) => header);
  }, [files]);

  const executeMerge = useCallback(() => {
    if (files.length < 2) {
      addLog('Aviso: São necessários pelo menos 2 datasets para unificação.', 'warning');
      return;
    }

    setEtlState(prev => ({ ...prev, isProcessing: true, error: null }));
    addLog(`Iniciando algoritmo de Full Outer Join via chave [${primaryKey}]`, 'info');

    setTimeout(() => {
      try {
        const result = DataEngine.mergeDatasets({ primaryKey, files });
        setEtlState({
          isProcessing: false,
          progress: 100,
          error: null,
          result,
        });
        addLog(`Unificação concluída com sucesso. Dataset mestre: ${result.rowCount} registros únicos.`, 'success');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro desconhecido na unificação.';
        setEtlState(prev => ({ ...prev, isProcessing: false, error: msg }));
        addLog(`Falha no Mecanismo de Unificação: ${msg}`, 'error');
      }
    }, 800);
  }, [files, primaryKey, addLog]);

  const downloadResult = useCallback(() => {
    if (!etlState.result) return;
    const buffer = DataEngine.exportToExcel(etlState.result);
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Master_Dataset_${new Date().getTime()}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    addLog('Exportação concluída.', 'success');
  }, [etlState.result, addLog]);

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    addLog('Arquivo removido da fila de processamento.', 'info');
  };

  return (
    <div className="min-h-screen bg-[#E4E3E0] text-[#141414] font-mono selection:bg-[#141414] selection:text-[#E4E3E0]">
      {/* Header Estilo DASHBOARD TÉCNICO */}
      <header className="border-b border-[#141414] p-6 flex justify-between items-center bg-[#D6D5D2]">
        <div className="flex items-center gap-3">
          <Database className="w-8 h-8" />
          <div>
            <h1 className="text-xl font-bold tracking-tighter uppercase italic">Relational Fusion Engine</h1>
            <p className="text-[10px] opacity-50 uppercase font-bold tracking-widest">N-Way Dataset Integration Node v1.0.4</p>
          </div>
        </div>
        <div className="flex gap-4">
           {etlState.result && (
             <button 
               onClick={downloadResult}
               className="flex items-center gap-2 bg-[#141414] text-[#E4E3E0] px-4 py-2 hover:opacity-90 active:scale-95 transition-all text-xs"
             >
               <Download size={14} /> EXPORT_MASTER
             </button>
           )}
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-80px)] overflow-hidden">
        {/* Painel de Controle Esquerdo */}
        <section className="lg:col-span-4 border-r border-[#141414] flex flex-col overflow-hidden bg-[#D6D5D2]/50">
          
          <div className="p-6 border-b border-[#141414]">
            <label className="text-[10px] items-center mb-2 block uppercase font-bold opacity-60">
              01 // Ingestão de Atributos
            </label>
            <div className="flex flex-col gap-3">
              <div className="relative group">
                <input 
                  type="file" 
                  multiple 
                  accept=".csv,.xlsx" 
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />
                <div className="border border-dashed border-[#141414] p-8 flex flex-col items-center gap-2 group-hover:bg-[#141414] group-hover:text-[#E4E3E0] transition-colors bg-white/50">
                  <Upload size={24} />
                  <span className="text-xs uppercase font-bold">Importar XLSX/CSV</span>
                </div>
              </div>
              <button 
                onClick={loadSamples}
                className="w-full border border-[#141414] p-2 text-[10px] uppercase font-bold hover:bg-[#141414] hover:text-[#E4E3E0] transition-all flex items-center justify-center gap-2"
              >
                <FileCode size={14} /> Gerar Amostra de Teste
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
             <label className="text-[10px] block uppercase font-bold opacity-60 px-2">
               Fila de Processamento ({files.length})
             </label>
             <AnimatePresence>
               {files.length === 0 ? (
                 <div className="p-8 text-center text-xs opacity-40 italic">Nenhum arquivo indexado no momento.</div>
               ) : (
                files.map((file) => (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    key={file.id} 
                    className="border border-[#141414] bg-white p-3 group hover:bg-[#141414]/5 transition-colors"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <div className="flex items-center gap-2 overflow-hidden">
                        <FileSpreadsheet size={14} className="flex-shrink-0" />
                        <span className="text-[11px] font-bold truncate uppercase">{file.name}</span>
                      </div>
                      <button onClick={() => removeFile(file.id)} className="opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all">
                        <X size={14} />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      <span className="text-[9px] bg-[#141414] text-white px-1.5 py-0.5 rounded-sm">{file.rowCount} ROWS</span>
                      <span className="text-[9px] border border-[#141414]/20 px-1.5 py-0.5 rounded-sm italic opacity-60">{file.headers.length} COLS</span>
                    </div>
                  </motion.div>
                ))
               )}
             </AnimatePresence>
          </div>

          <div className="p-6 border-t border-[#141414] bg-[#D6D5D2]">
            <label className="text-[11px] block uppercase font-bold mb-3 italic">
              Configuração de Relacionamento
            </label>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] block opacity-50 mb-1 uppercase">Chave Primária Técnica (JOIN_ON)</label>
                <select 
                  value={primaryKey}
                  onChange={(e) => setPrimaryKey(e.target.value)}
                  className="w-full bg-white border border-[#141414] p-2 text-xs focus:outline-none focus:ring-1 focus:ring-black"
                >
                  {commonHeaders.length > 0 ? (
                    commonHeaders.map(h => <option key={h} value={h}>{h}</option>)
                  ) : (
                    <option value="ID">ID (Padrão)</option>
                  )}
                  {files.length > 0 && Array.from(new Set(files.flatMap(f => f.headers))).map(h => (
                    !commonHeaders.includes(h) && <option key={h} value={h}>{h} (Unilateral)</option>
                  ))}
                </select>
              </div>

              <button 
                onClick={executeMerge}
                disabled={files.length < 2 || etlState.isProcessing}
                className={cn(
                  "w-full py-4 flex items-center justify-center gap-2 transition-all font-bold uppercase text-sm",
                  files.length < 2 || etlState.isProcessing
                    ? "bg-[#141414]/20 text-[#141414]/50 cursor-not-allowed"
                    : "bg-[#141414] text-[#E4E3E0] hover:scale-[1.02] active:scale-95 shadow-lg"
                )}
              >
                {etlState.isProcessing ? (
                  <>Processing Engine...</>
                ) : (
                  <>
                    <Combine size={18} /> Executar Merge Relacional
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Central / Direita: Resultados e Monitoramento */}
        <section className="lg:col-span-8 flex flex-col overflow-hidden bg-white">
          <div className="flex-1 flex flex-col overflow-hidden">
             {/* Cabeçalho do Monitor */}
             <div className="border-b border-[#141414] px-6 py-2 flex justify-between items-center bg-[#E4E3E0]/30 h-10">
                <span className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                  <History size={12} /> Console de Operações_ETL
                </span>
                <span className="text-[10px] opacity-40">Status: {etlState.isProcessing ? 'BUSY' : 'READY'}</span>
             </div>

             {/* Monitor de Logs */}
             <div className="h-40 border-b border-[#141414] bg-[#141414] text-[#80FF80] p-4 overflow-y-auto font-mono text-[10px] leading-relaxed">
                {logs.length === 0 && <div className="opacity-40 italic">&gt; Aguardando inputs de dados...</div>}
                {logs.map((log, idx) => (
                  <div key={idx} className={cn(
                    "mb-1 flex gap-2",
                    log.type === 'error' && 'text-red-400',
                    log.type === 'warning' && 'text-yellow-400',
                    log.type === 'success' && 'text-blue-400'
                  )}>
                    <span className="opacity-50 text-[9px]">[{log.timestamp}]</span>
                    <span>&gt; {log.message}</span>
                  </div>
                ))}
             </div>

             {/* Resultado ou Placeholder */}
             <div className="flex-1 overflow-auto bg-[#F0EFED] flex flex-col">
                <AnimatePresence mode="wait">
                  {!etlState.result ? (
                    <motion.div 
                      key="empty"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="flex-1 flex flex-col items-center justify-center opacity-30 gap-4"
                    >
                      <FileCode size={64} strokeWidth={1} />
                      <div className="text-center max-w-md">
                        <p className="text-xs uppercase font-bold mb-2">Sem Dados Master Processados</p>
                        <p className="text-[10px]">Carregue dois ou mais conjuntos de dados para iniciar a unificação horizontal baseada em chave primária técnica.</p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="result"
                      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                      className="flex-1 flex flex-col"
                    >
                      <div className="sticky top-0 bg-white border-b border-[#141414] p-4 flex justify-between items-center z-20">
                         <div className="flex items-center gap-4">
                           <CheckCircle2 className="text-blue-600" />
                           <div>
                             <h3 className="text-sm font-bold uppercase">Merge Completo: {etlState.result.name}</h3>
                             <p className="text-[9px] opacity-60 italic">Algoritmo: N-Way Full Outer Join | Delta: +{etlState.result.rowCount - Math.max(...files.map(f => f.rowCount))} registros originais</p>
                           </div>
                         </div>
                         <div className="flex items-center gap-2 bg-[#141414]/5 px-3 py-1 text-[10px] font-bold border border-[#141414]/10">
                           <Combine size={12} /> {etlState.result.headers.length} COLUNAS UNIFICADAS
                         </div>
                      </div>

                      <div className="overflow-auto max-h-full">
                        <table className="w-full text-left border-collapse text-[10px]">
                          <thead className="sticky top-0 bg-[#E4E3E0] z-10 border-b border-[#141414]">
                            <tr>
                              {etlState.result.headers.map(h => (
                                <th key={h} className={cn(
                                  "p-3 uppercase font-bold border-r border-[#141414]/10",
                                  h === primaryKey && "text-blue-600 bg-blue-50"
                                )}>
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {etlState.result.data.slice(0, 100).map((row, i) => (
                              <tr key={i} className="border-b border-[#141414]/5 bg-white hover:bg-yellow-50 transition-colors">
                                {etlState.result?.headers.map(h => (
                                  <td key={h} className={cn(
                                    "p-3 border-r border-[#141414]/10 truncate max-w-[150px]",
                                    row[h] === null && "italic opacity-30 text-[9px]",
                                    h === primaryKey && "font-bold bg-blue-50/30"
                                  )}>
                                    {row[h] === null ? 'NULL' : String(row[h])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                            {etlState.result.data.length > 100 && (
                              <tr>
                                <td colSpan={etlState.result.headers.length} className="p-4 text-center italic opacity-40 bg-[#141414]/5">
                                  Visualização limitada aos primeiros 100 de {etlState.result.rowCount} registros. Exporte para ver o dataset completo.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
             </div>
          </div>
        </section>
      </main>

      <footer className="h-20 border-t border-[#141414] flex items-center justify-between px-8 text-[9px] uppercase tracking-widest font-bold bg-[#D6D5D2]">
        <div className="flex gap-8">
          <div>ENGINE_LOAD: 0.00ms (CACHED)</div>
          <div>JOIN_STRATEGY: HASH_MAP_INDEX</div>
          <div>INTEGRITY: 100% RECOVERED</div>
        </div>
        <div className="opacity-40">
          ETL INTEGRATION NODE // {new Date().toLocaleDateString()}
        </div>
      </footer>
    </div>
  );
}

