/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DataFrame {
  id: string;
  name: string;
  headers: string[];
  data: Record<string, any>[];
  rowCount: number;
}

export interface MergeConfig {
  primaryKey: string;
  files: DataFrame[];
}

export interface ETLState {
  isProcessing: boolean;
  progress: number;
  error: string | null;
  result: DataFrame | null;
}

export type OperationLog = {
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
};
