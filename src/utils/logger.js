export function logStage(stage, details = {}) {
    const timestamp = new Date().toISOString();

    console.log(`[${timestamp}] [${stage}]`, details);
}