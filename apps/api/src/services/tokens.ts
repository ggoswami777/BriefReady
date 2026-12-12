import {
    createHash,
    randomBytes,
    timingSafeEqual,
} from "node:crypto";

export function createOpaqueToken():string{
    return randomBytes(16).toString("base64url");
}

export function hashToken(token:string):string{
    return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(
    suppliedToken:string,
    storedTokenHash:string,
):boolean{
    const suppliedHash=hashToken(suppliedToken);
    return timingSafeEqual(
        Buffer.from(suppliedHash,"hex"),
        Buffer.from(storedTokenHash,"hex")
    )
}