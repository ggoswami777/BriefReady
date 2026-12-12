import type { BriefItem } from "@briefready/schema";
import type {
  LLMClient,
  LLMExtractionRequest,
} from "./client";

export type FakeLLMReply =
  | BriefItem[]
  | Error
  | ((
      request: LLMExtractionRequest,
    ) => BriefItem[] | Error | Promise<BriefItem[] | Error>);

export class FakeLLMClient implements LLMClient {
  readonly requests: LLMExtractionRequest[] = [];

  private readonly replies: FakeLLMReply[];
  private nextReplyIndex = 0;

  constructor(replies: FakeLLMReply[]) {
    this.replies = replies;
  }

  async extract(
    input: string | LLMExtractionRequest,
  ): Promise<BriefItem[]> {
    const request: LLMExtractionRequest =
      typeof input === "string" ? { rawText: input } : input;

    this.requests.push(request);

    const reply = this.replies[this.nextReplyIndex];

    if (reply === undefined) {
      throw new Error(
        `FakeLLMClient has no reply for request ${this.nextReplyIndex + 1}.`,
      );
    }

    this.nextReplyIndex += 1;

    const resolved =
      typeof reply === "function" ? await reply(request) : reply;

    if (resolved instanceof Error) {
      throw resolved;
    }

    return structuredClone(resolved);
  }
}