/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { DataFrame, MergeConfig } from '../types';

export class DataEngine {
  /**
   * Pipeline de Ingestão: Converte arquivos binários em DataFrames estruturados
   */
  static async ingestFile(file: File): Promise<DataFrame> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet) as Record<string, any>[];

          const headers = jsonData.length > 0 ? Object.keys(jsonData[0]) : [];

          resolve({
            id: crypto.randomUUID(),
            name: file.name,
            headers,
            data: jsonData,
            rowCount: jsonData.length,
          });
        } catch (err) {
          reject(new Error(`Falha na ingestão do arquivo ${file.name}: ${err}`));
        }
      };
      reader.onerror = () => reject(new Error('Erro na leitura do buffer.'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Mecanismo de Unificação (N-Way Full Outer Join)
   * Garante Full Data Retention (A ∪ B ∪ ... ∪ N)
   */
  static mergeDatasets(config: MergeConfig): DataFrame {
    const { primaryKey, files } = config;
    const masterMap = new Map<string, Record<string, any>>();
    const allHeadersSet = new Set<string>();

    // 1. Identificar todos os headers únicos (Lógica de Matching & Identificação)
    files.forEach(df => {
      df.headers.forEach(h => allHeadersSet.add(h));
    });

    const allHeaders = Array.from(allHeadersSet);

    // 2. Processamento Iterativo (Pipeline de Transformação)
    files.forEach((df) => {
      df.data.forEach((row) => {
        const pkValue = String(row[primaryKey] ?? `ORPHAN-${crypto.randomUUID()}`);
        
        // Obter registro existente ou criar novo (Full Outer Join base)
        const existingRow = masterMap.get(pkValue) || this.createEmptyRow(allHeaders, primaryKey, pkValue);
        
        // Enriquecimento Horizontal (Merge lateral)
        // Sobrescreve apenas se o valor atual for nulo/indefinido para evitar perda de dados
        Object.keys(row).forEach((key) => {
          if (row[key] !== undefined && row[key] !== null && row[key] !== '') {
            existingRow[key] = row[key];
          }
        });

        masterMap.set(pkValue, existingRow);
      });
    });

    const resultData = Array.from(masterMap.values());

    return {
      id: 'result-master',
      name: 'Dataset Consolidado',
      headers: allHeaders,
      data: resultData,
      rowCount: resultData.length,
    };
  }

  /**
   * Normalização de Nulos: Garante que cada registro tenha todas as chaves do dataset mestre
   */
  private static createEmptyRow(headers: string[], pk: string, pkValue: string): Record<string, any> {
    const row: Record<string, any> = {};
    headers.forEach(h => {
      row[h] = null; // Tratamento explícito de missing values
    });
    row[pk] = pkValue;
    return row;
  }

  /**
   * Exportação: Converte o DataFrame final em um arquivo buffer
   */
  static exportToExcel(df: DataFrame): Uint8Array {
    const worksheet = XLSX.utils.json_to_sheet(df.data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'MasterData');
    return XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
  }

  /**
   * Gerador de dados para teste rápido
   */
  static generateMockDatasets(): DataFrame[] {
    const df1: Record<string, any>[] = [
      { ID: '101', Nome: 'Carlos Silva', Cargo: 'Engenheiro' },
      { ID: '102', Nome: 'Ana Rocha', Cargo: 'Designer' },
      { ID: '103', Nome: 'Beto Lima', Cargo: 'Marketing' }
    ];

    const df2: Record<string, any>[] = [
      { ID: '101', Salario: 8500, Local: 'SP' },
      { ID: '102', Salario: 7200, Local: 'RJ' },
      { ID: '104', Salario: 9100, Local: 'MG' }
    ];

    return [
      {
        id: 'mock-1',
        name: 'Dataset_RH.xlsx',
        headers: ['ID', 'Nome', 'Cargo'],
        data: df1,
        rowCount: 3
      },
      {
        id: 'mock-2',
        name: 'Dataset_Financeiro.xlsx',
        headers: ['ID', 'Salario', 'Local'],
        data: df2,
        rowCount: 3
      }
    ];
  }
}
