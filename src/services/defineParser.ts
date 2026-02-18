import crypto from "node:crypto";
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path, { parse } from "node:path";
import readline from "node:readline";
import parseDefineXmlModule, {
  ArmDefine20,
  ArmDefine21,
  Define20,
  Define21,
  TranslatedText,
} from "parse-define-xml";

// Handle CJS default export interop (package exports `exports.default`)
const parseDefineXml =
  (parseDefineXmlModule as unknown as { default: typeof parseDefineXmlModule })
    .default ?? parseDefineXmlModule;
import { DEFINE_20_NAMESPACE, DEFINE_21_NAMESPACE } from "../constants.js";
import {
  ArmResultSummary,
  Codelist,
  CodelistItem,
  CodelistSummary,
  DatasetSummary,
  DefineVersion,
  DocumentMetadata,
  ExternalCodelist,
  LoadedDocument,
  SearchResult,
  VariableSummary,
} from "../types.js";
import { DocumentCache } from "./cache.js";

interface EntitySelector {
  oid?: string;
  name?: string;
}

export class DefineXmlService {
  private readonly cache: DocumentCache;

  public constructor(cache?: DocumentCache) {
    this.cache = cache ?? new DocumentCache();
  }

  public async loadDocument(filePath: string): Promise<DocumentMetadata> {
    const resolvedPath = path.resolve(filePath);

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`File not found: ${resolvedPath}`);
    }

    const stats = await fsPromises.stat(resolvedPath);
    const { defineVersion, arm } = await this.readOdmAttributes(resolvedPath);

    const xmlContent = await fsPromises.readFile(resolvedPath, "utf8");

    const parsed = await parseDefineXml(xmlContent, defineVersion, arm);

    const parsedPath = path.parse(resolvedPath);
    const documentId = this.createDocumentId(resolvedPath, stats.mtimeMs);

    const metadata: DocumentMetadata = {
      documentId,
      fullPath: resolvedPath,
      filename: parsedPath.base,
      folder: parsedPath.dir,
      size: stats.size,
      lastModified: stats.mtimeMs,
      defineVersion,
      arm,
      loadedAt: Date.now(),
    };

    const loadedDocument: LoadedDocument = {
      metadata,
      parsed,
    };

    this.cache.set(loadedDocument);
    return metadata;
  }

  public closeDocument(documentId: string): boolean {
    return this.cache.delete(documentId);
  }

  public async reloadDocument(documentId: string): Promise<DocumentMetadata> {
    const existing = this.getDocument(documentId);
    const filePath = existing.metadata.fullPath;
    this.cache.delete(documentId);
    return this.loadDocument(filePath);
  }

  public getDocumentMetadata(documentId: string): DocumentMetadata {
    return this.getDocument(documentId).metadata;
  }

  public getMetadataSummary(documentId: string): Record<string, unknown> {
    const document = this.getDocument(documentId);
    const datasets = this.listDatasets(documentId);
    const variables = this.listAllVariables(documentId);
    const codelists = this.listCodelists(documentId);
    const armResults = this.listArmResults(documentId);

    return {
      metadata: document.metadata,
      counts: {
        datasets: datasets.length,
        variables: variables.length,
        codelists: codelists.length,
        arm_results: armResults.length,
      },
    };
  }

  private getDescription(
    doc: TranslatedText[] | undefined,
    lang?: string,
  ): string | undefined {
    if (!doc) {
      return undefined;
    }

    // If lang is specified, try to find the matching translation
    if (lang) {
      const matching = doc.find((d) => d.xml_lang === lang);
      if (matching) {
        return matching.value;
      }
    }

    // Fallback to the first available description
    if (doc.length > 0 && doc[0]) {
      return doc[0]!.value;
    }
  }

  private parseDataset(documentId: string, datasetOid: string): DatasetSummary {
    const parsed = this.getDocument(documentId).parsed;
    const ds = parsed.odm.study.metaDataVersion.itemGroupDefs[datasetOid];
    const defineVersion = parsed.odm.study.metaDataVersion.defineVersion;
    if (!ds) {
      throw new Error(`Dataset not found for OID: ${datasetOid}`);
    }

    let datasetClass: string | undefined = undefined;
    if (ds.class) {
      if (defineVersion === "2.0") {
        datasetClass = (ds as Define20.ItemGroupDef).class;
      } else if (defineVersion === "2.1") {
        const define21Class = (ds as Define21.ItemGroupDef).class;
        datasetClass = define21Class?.name;
        const subClasses = define21Class?.subClasses?.map(
          (subClass) => subClass.name,
        );
        if (subClasses && subClasses.length > 0) {
          datasetClass += ` (${subClasses.join(", ")})`;
        }
      }
    }
    const summary: DatasetSummary = {
      oid: datasetOid,
      name: ds.name,
      domain: ds?.domain,
      class: datasetClass,
      structure: ds?.structure,
      label: this.getDescription(ds?.description),
    };
    return summary;
  }

  private parseVariables(
    documentId: string,
    itemGroupOid?: string,
    validDefOid?: string,
  ): VariableSummary[] {
    const result: VariableSummary[] = [];
    const parsed = this.getDocument(documentId).parsed;
    const itemGroupDefs = parsed.odm.study.metaDataVersion.itemGroupDefs;
    const itemDefs = parsed.odm.study.metaDataVersion.itemDefs;
    const valueListDefs = parsed.odm.study.metaDataVersion.valueListDefs ?? {};
    const methods = parsed.odm.study.metaDataVersion.methodDefs ?? {};
    const comments = parsed.odm.study.metaDataVersion.commentDefs ?? {};

    let itemRefs: Record<string, Define20.ItemRef | Define21.ItemRef> = {};
    let itemRefsOrder: string[] = [];
    let datasetName: string | undefined = undefined;
    if (
      itemGroupOid &&
      itemGroupDefs[itemGroupOid] &&
      itemGroupDefs[itemGroupOid].itemRefs
    ) {
      itemRefs = itemGroupDefs[itemGroupOid].itemRefs;
      itemRefsOrder = itemGroupDefs[itemGroupOid].itemRefsOrder ?? [];
      datasetName = itemGroupDefs[itemGroupOid].name;
    } else if (
      validDefOid &&
      valueListDefs[validDefOid] &&
      valueListDefs[validDefOid].itemRefs
    ) {
      itemRefs = valueListDefs[validDefOid].itemRefs;
      itemRefsOrder = valueListDefs[validDefOid].itemRefsOrder ?? [];
    }

    itemRefsOrder.forEach((itemRefOid) => {
      const itemRef = itemRefs[itemRefOid]!;

      let method: string | undefined;
      if (itemRef?.methodOid) {
        method = this.getDescription(methods[itemRef.methodOid]?.description);
      }
      const itemDef = itemDefs[itemRef.itemOid];
      let comment: string | undefined;
      if (itemDef?.commentOid) {
        comment = this.getDescription(
          comments[itemDef.commentOid]?.description,
        );
      }

      const description: string = method || "" + comment || "";

      let vlm: VariableSummary[] | undefined;
      if (itemDef?.valueListRef) {
        vlm = this.parseVariables(documentId, undefined, itemDef.valueListRef);
      }

      const item: VariableSummary = {
        oid: itemDef?.oid || "",
        datasetName: datasetName || "",
        name: itemDef?.name || "",
        dataType: itemDef?.dataType || "",
        length: itemDef?.length ?? "",
        significantDigitsForListings: itemDef?.significantDigits ?? "",
        codeListRef: itemDef?.codeListRef ?? "",
        origin: itemDef?.origins?.[0]?.type ?? "",
        description,
        vlm,
      };
      result.push(item);
    });
    return result;
  }

  public listDatasets(documentId: string): DatasetSummary[] {
    const parsed = this.getDocument(documentId).parsed;
    const itemGroupDefs = parsed.odm.study.metaDataVersion.itemGroupDefs;

    return Object.keys(itemGroupDefs).map((oid) => {
      return this.parseDataset(documentId, oid);
    });
  }

  public getDataset(
    documentId: string,
    name: string,
  ): { dataset: DatasetSummary; variables: VariableSummary[] } {
    const parsed = this.getDocument(documentId).parsed;
    const datasets = Object.values(
      parsed.odm.study.metaDataVersion.itemGroupDefs,
    );
    const dataset = datasets.find(
      (ds) => ds.name.toLowerCase() === name.toLowerCase(),
    );
    if (!dataset) {
      throw new Error("Dataset not found for provided selector.");
    }

    const variables = this.parseVariables(documentId, dataset.oid);

    return {
      dataset: this.parseDataset(documentId, dataset.oid),
      variables,
    };
  }

  public listAllVariables(
    documentId: string,
    datasetName?: string,
  ): VariableSummary[] {
    const parsed = this.getDocument(documentId).parsed;
    const itemGroupDefs = parsed.odm.study.metaDataVersion.itemGroupDefs;
    const itemGroupDefsOrder =
      parsed.odm.study.metaDataVersion.itemGroupDefsOrder ?? [];

    if (datasetName) {
      const dataset = Object.values(itemGroupDefs).find(
        (ds) => ds.name.toLowerCase() === datasetName.toLowerCase(),
      );
      if (!dataset) {
        throw new Error("Dataset not found for provided selector.");
      }
      return this.parseVariables(documentId, dataset.oid);
    }

    return itemGroupDefsOrder.flatMap((igOid) => {
      return this.parseVariables(documentId, igOid);
    });
  }

  public getVariable(
    documentId: string,
    name: string,
    datasetName: string,
  ): VariableSummary {
    const parsed = this.getDocument(documentId).parsed;
    const itemGroupDefs = parsed.odm.study.metaDataVersion.itemGroupDefs;
    const ds = Object.values(itemGroupDefs).find(
      (ds) => ds.name.toLowerCase() === datasetName.toLowerCase(),
    );
    if (!ds) {
      throw new Error("Dataset not found for provided selector.");
    }
    const variables = this.parseVariables(documentId, ds.oid);

    const variable = variables.find(
      (dsVar) => dsVar.name.toLowerCase() === name.toLowerCase(),
    );
    if (!variable) {
      throw new Error("Variable not found for provided selector.");
    } else {
      return variable;
    }
  }

  public listCodelists(documentId: string): CodelistSummary[] {
    const parsed = this.getDocument(documentId).parsed;
    const codelists = Object.values(
      parsed.odm.study.metaDataVersion.codeLists ?? {},
    );

    return codelists.map((codelist) => {
      const codeListItems = codelist.codeListItems ?? [];
      const enumeratedItems = codelist.enumeratedItems ?? [];

      return {
        oid: codelist.oid,
        name: codelist.name,
        dataType: codelist.dataType,
        itemCount: codeListItems.length + enumeratedItems.length,
        isExternal: Boolean(codelist.externalCodeList),
      };
    });
  }

  public getCodelist(
    documentId: string,
    name: string,
  ): Codelist | ExternalCodelist {
    const parsed = this.getDocument(documentId).parsed;
    const codelists = Object.values(
      parsed.odm.study.metaDataVersion.codeLists ?? {},
    );

    const codelist = codelists.find(
      (entry) => entry.name.toLowerCase() === name.toLowerCase(),
    );
    if (!codelist) {
      throw new Error("Codelist not found for provided selector.");
    }

    const isExternal = Boolean(codelist.externalCodeList);

    if (isExternal) {
      const external = codelist.externalCodeList!;
      return {
        name: codelist.name,
        dataType: codelist.dataType,
        isExternal,
        dictionary: external.dictionary,
        version: external.version,
        ref: external.ref,
        href: external.href,
      };
    } else {
      let items: CodelistItem[] = [];
      if (codelist.codeListItems) {
        items = (codelist.codeListItems ?? []).map((clItems) => ({
          codedValue: clItems.codedValue,
          rank: clItems.rank,
          decode: this.getDescription(clItems.decode),
        }));
      } else if (codelist.enumeratedItems) {
        items = (codelist.enumeratedItems ?? []).map((enumItem) => ({
          codedValue: enumItem.codedValue,
          orderNumber: enumItem.orderNumber,
        }));
      }

      return {
        oid: codelist.oid,
        name: codelist.name,
        isExternal,
        dataType: codelist.dataType,
        items,
      };
    }
  }

  public listArmResults(documentId: string): ArmResultSummary[] {
    const parsed = this.getDocument(documentId).parsed;
    const results = this.getAnalysisResults(parsed);

    return results.map(({ resultDisplayOid, analysisResult }) => ({
      oid: analysisResult.oid,
      resultDisplayOid,
      parameterOid: analysisResult.parameterOid,
      analysisReason: analysisResult.analysisReason,
      analysisPurpose: analysisResult.analysisPurpose,
    }));
  }

  public getArmResult(
    documentId: string,
    arOid: string,
  ): Record<string, unknown> {
    const parsed = this.getDocument(documentId).parsed;
    const results = this.getAnalysisResults(parsed);

    const result = results.find(
      ({ analysisResult }) => analysisResult.oid === arOid,
    );
    if (!result) {
      throw new Error("ARM AnalysisResult not found for provided OID.");
    }

    return {
      analysisResult: result.analysisResult,
      analysisDatasets: Object.values(
        result.analysisResult.analysisDatasets.analysisDatasets,
      ),
      documentation: result.analysisResult.documentation
        ? [result.analysisResult.documentation]
        : [],
      programmingCode: result.analysisResult.programmingCode
        ? [result.analysisResult.programmingCode]
        : [],
    };
  }

  public search(documentId: string, query: string): SearchResult {
    const normalizedQuery = query.toLowerCase();
    const q = normalizedQuery;
    const matches = (s?: string | number): boolean =>
      s !== undefined && String(s).toLowerCase().includes(q);

    const datasets = this.listDatasets(documentId).filter(
      (entry) =>
        matches(entry.oid) ||
        matches(entry.name) ||
        matches(entry.class) ||
        matches(entry.structure) ||
        matches(entry.domain) ||
        matches(entry.label),
    );

    const matchesVariable = (entry: VariableSummary): boolean =>
      matches(entry.oid) ||
      matches(entry.datasetName) ||
      matches(entry.name) ||
      matches(entry.dataType) ||
      matches(entry.length) ||
      matches(entry.codeListRef) ||
      matches(entry.origin) ||
      matches(entry.description) ||
      (entry.vlm?.some((v) => matchesVariable(v)) ?? false);

    const variables = this.listAllVariables(documentId).filter(matchesVariable);

    const rawCodelists = Object.values(
      this.getDocument(documentId).parsed.odm.study.metaDataVersion.codeLists ??
        {},
    );
    const codelistOidsWithMatchingItems = new Set(
      rawCodelists
        .filter((cl) => {
          const codeListItems = cl.codeListItems ?? [];
          const enumeratedItems = cl.enumeratedItems ?? [];
          return (
            codeListItems.some(
              (item) =>
                matches(item.codedValue) ||
                matches(this.getDescription(item.decode)),
            ) || enumeratedItems.some((item) => matches(item.codedValue))
          );
        })
        .map((cl) => cl.oid),
    );
    const codelists = this.listCodelists(documentId).filter(
      (entry) =>
        matches(entry.oid) ||
        matches(entry.name) ||
        matches(entry.dataType) ||
        codelistOidsWithMatchingItems.has(entry.oid),
    );

    const armResults = this.listArmResults(documentId).filter(
      (entry) =>
        matches(entry.oid) ||
        matches(entry.parameterOid) ||
        matches(entry.analysisReason) ||
        matches(entry.analysisPurpose),
    );

    return {
      query,
      counts: {
        datasets: datasets.length,
        variables: variables.length,
        codelists: codelists.length,
        arm_results: armResults.length,
      },
      datasets,
      variables,
      codelists,
      arm_results: armResults,
    };
  }

  private getDocument(documentId: string): LoadedDocument {
    const document = this.cache.get(documentId);
    if (!document) {
      throw new Error(`Document not loaded for document_id: ${documentId}`);
    }
    return document;
  }

  private createDocumentId(filePath: string, mtimeMs: number): string {
    const hash = crypto
      .createHash("md5")
      .update(`${filePath}:${mtimeMs}:${Date.now()}`)
      .digest("hex")
      .slice(0, 12);

    return `${path.parse(filePath).name}_${hash}`;
  }

  private async readOdmAttributes(
    filePath: string,
  ): Promise<{ defineVersion: DefineVersion; arm: boolean }> {
    const fileStream = fs.createReadStream(filePath, { encoding: "utf8" });
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity,
    });

    let odmTag = "";
    let insideOdmTag = false;

    try {
      for await (const line of rl) {
        if (!insideOdmTag && /^\s*<odm(\s+|$)/i.test(line)) {
          insideOdmTag = true;
          odmTag += line;
        } else if (insideOdmTag) {
          odmTag += line;
        }

        if (insideOdmTag && odmTag.includes(">")) {
          const tagEndIndex = odmTag.indexOf(">");
          odmTag = odmTag.substring(0, tagEndIndex + 1);
          break;
        }
      }

      rl.close();
      fileStream.close();

      if (!odmTag) {
        throw new Error("Invalid Define-XML file: ODM element not found");
      }

      let defineVersion: DefineVersion = "2.0";
      const namespaceMatch = odmTag.match(/xmlns:def=\"([^\"]+)\"/);
      if (namespaceMatch?.[1] === DEFINE_21_NAMESPACE) {
        defineVersion = "2.1";
      }
      if (namespaceMatch?.[1] === DEFINE_20_NAMESPACE) {
        defineVersion = "2.0";
      }

      const arm = Boolean(odmTag.match(/xmlns:arm=\"([^\"]+)\"/));
      return { defineVersion, arm };
    } catch (error) {
      rl.close();
      fileStream.close();
      throw error;
    }
  }

  private getAnalysisResults(parsed: LoadedDocument["parsed"]): Array<{
    resultDisplayOid: string;
    analysisResult: ArmDefine20.AnalysisResult | ArmDefine21.AnalysisResult;
  }> {
    const metaDataVersion = parsed.odm.study.metaDataVersion;
    if (!("analysisResultDisplays" in metaDataVersion)) {
      return [];
    }

    const resultDisplays =
      metaDataVersion.analysisResultDisplays.resultDisplays;

    return Object.values(resultDisplays).flatMap((resultDisplay) =>
      Object.values(resultDisplay.analysisResults).map((analysisResult) => ({
        resultDisplayOid: resultDisplay.oid,
        analysisResult,
      })),
    );
  }

  public hasArm(documentId: string): boolean {
    return this.getDocument(documentId).metadata.arm;
  }

  public listDocuments(): DocumentMetadata[] {
    return this.cache.list().map((doc) => doc.metadata);
  }

  public isLoaded(documentId: string): boolean {
    return this.cache.has(documentId);
  }
}
