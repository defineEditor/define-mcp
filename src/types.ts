import { DefineXml } from "parse-define-xml";
export type DefineVersion = "2.0" | "2.1";
export type ResponseFormat = "json" | "markdown";

export interface OidNamePair {
  oid?: string;
  name?: string;
}

export interface DocumentMetadata {
  documentId: string;
  fullPath: string;
  filename: string;
  folder: string;
  size: number;
  lastModified: number;
  defineVersion: DefineVersion;
  arm: boolean;
  loadedAt: number;
}

export interface LoadedDocument {
  metadata: DocumentMetadata;
  parsed: DefineXml;
}

export interface PaginationInput {
  offset: number;
  limit: number;
}

export interface PaginationOutput<T> {
  total: number;
  count: number;
  offset: number;
  has_more: boolean;
  next_offset?: number;
  items: T[];
}

export interface DatasetSummary {
  oid: string;
  name: string;
  class?: string;
  structure?: string;
  domain?: string;
  label?: string;
}

export interface VariableSummary {
  oid: string;
  datasetName: string;
  name: string;
  dataType: string;
  length: string | number;
  significantDigitsForListings?: string | number;
  codeListRef?: string;
  origin?: string;
  description?: string;
  vlm?: VariableSummary[];
}

export interface CodelistItem {
  codedValue: string;
  decode?: string;
  orderNumber?: number;
  rank?: number;
}

export interface Codelist {
  oid: string;
  name: string;
  dataType: string;
  isExternal: false;
  items: CodelistItem[];
}

export interface ExternalCodelist {
  name: string;
  dataType: string;
  isExternal: true;
  dictionary: string;
  version: string;
  ref?: string;
  href?: string;
}

export interface CodelistSummary {
  oid: string;
  name: string;
  dataType: string;
  itemCount: number;
  isExternal: boolean;
}

export interface ArmResultSummary {
  oid?: string;
  resultDisplayOid?: string;
  parameterOid?: string;
  analysisReason?: string;
  analysisPurpose?: string;
}

export interface SearchResult {
  query: string;
  counts: {
    datasets: number;
    variables: number;
    codelists: number;
    arm_results: number;
  };
  datasets: DatasetSummary[];
  variables: VariableSummary[];
  codelists: CodelistSummary[];
  arm_results: ArmResultSummary[];
}
