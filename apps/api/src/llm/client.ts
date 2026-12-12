import type { BriefItem } from "@briefready/schema";


export interface LLMClient{
    extract(rawText:string):Promise<BriefItem[]>;
}

export class LLMConfigurationError extends Error{
    constructor(message:string){
        super(message);
        this.name="LLMConfigurationError";
    }
}

export class LLMResponseError extends Error{
    constructor(message:string){
        super(message);
        this.name="LLMResponseError";
    }
}