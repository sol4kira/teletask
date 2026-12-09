
import test from "node:test";
import assert from "node:assert/strict";

import { createAIProvider } from "../../config/ai-provider.js";

// Mock providers avoid initializing real AI clients.
const mockGeminiProvider = {
    name: "gemini"
};

const mockGroqProvider = {
    name: "groq"
};

const mockFactories = {
    gemini: () => mockGeminiProvider,
    groq: () => mockGroqProvider
};

test("Select Gemini when explicitly requested", () => {
    const provider = createAIProvider({
        providerName: "gemini",
        providerFactories: mockFactories
    });

    assert.equal(provider, mockGeminiProvider);
});

test("Select Groq when explicitly requested", () => {
    const provider = createAIProvider({
        providerName: "groq",
        providerFactories: mockFactories
    });

    assert.equal(provider, mockGroqProvider);
});

test("Normalize provider names to lowercase", () => {
    const provider = createAIProvider({
        providerName: "Groq",
        providerFactories: mockFactories
    });

    assert.equal(provider, mockGroqProvider);
});

test("Remove whitespace around provider names", () => {
    const provider = createAIProvider({
        providerName: "  gemini  ",
        providerFactories: mockFactories
    });

    assert.equal(provider, mockGeminiProvider);
});

test("Default to Groq when AI_PROVIDER is not configured", () => {
    const originalProvider = process.env.AI_PROVIDER;

    try {
        delete process.env.AI_PROVIDER;

        const provider = createAIProvider({
            providerFactories: mockFactories
        });

        assert.equal(provider, mockGroqProvider);
    } finally {
        if (originalProvider === undefined) {
            delete process.env.AI_PROVIDER;
        } else {
            process.env.AI_PROVIDER = originalProvider;
        }
    }
});

test("Reject unsupported provider names", () => {
    assert.throws(
        () => createAIProvider({
            providerName: "unsupported",
            providerFactories: mockFactories
        }),
        {
            message: /Unsupported AI provider: "unsupported"/
        }
    );
});

test("Reject empty provider names", () => {
    assert.throws(
        () => createAIProvider({
            providerName: "   ",
            providerFactories: mockFactories
        }),
        {
            message: "AI provider name must be a non-empty string."
        }
    );
});

test("Reject non-string provider names", () => {
    assert.throws(
        () => createAIProvider({
            providerName: 123,
            providerFactories: mockFactories
        }),
        {
            message: "AI provider name must be a non-empty string."
        }
    );
});

test("Reject null provider names", () => {
    assert.throws(
        () => createAIProvider({
            providerName: null,
            providerFactories: mockFactories
        }),
        {
            message: "AI provider name must be a non-empty string."
        }
    );
});
