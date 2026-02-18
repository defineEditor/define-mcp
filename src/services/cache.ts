import { LoadedDocument } from "../types.js";

export class DocumentCache {
  private readonly documents = new Map<string, LoadedDocument>();

  public set(document: LoadedDocument): void {
    this.documents.set(document.metadata.documentId, document);
  }

  public get(documentId: string): LoadedDocument | undefined {
    return this.documents.get(documentId);
  }

  public delete(documentId: string): boolean {
    return this.documents.delete(documentId);
  }

  public has(documentId: string): boolean {
    return this.documents.has(documentId);
  }

  public list(): LoadedDocument[] {
    return Array.from(this.documents.values());
  }
}
