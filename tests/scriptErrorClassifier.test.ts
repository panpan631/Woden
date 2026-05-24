/**
 * Script Error Classification v0 — Unit Tests
 *
 * Covers:
 * - Python SyntaxError with line number
 * - ModuleNotFoundError
 * - ImportError
 * - FileNotFoundError
 * - PermissionError
 * - Path validation error
 * - Unknown error fallback
 * - Empty / null / undefined input
 */
import { describe, it, expect } from "vitest";
import { classifyScriptError } from "../shared/scriptErrorClassifier";

describe("classifyScriptError", () => {
  // ── SyntaxError ────────────────────────────────────────────────────

  describe("Python SyntaxError", () => {
    it("classifies a SyntaxError with a traceback line number", () => {
      const result = classifyScriptError(
        '  File "C:\\script.py", line 42, in <module>\n' +
        "    print('hello'\n" +
        "SyntaxError: unexpected EOF while parsing"
      );

      expect(result.type).toBe("syntax_error");
      expect(result.line).toBe(42);
      expect(result.summary).toContain("Syntax error at line 42");
      expect(result.canRetry).toBe(true);
    });

    it("classifies a SyntaxError without a traceback", () => {
      const result = classifyScriptError(
        'SyntaxError: invalid syntax at line 15'
      );

      expect(result.type).toBe("syntax_error");
      expect(result.line).toBe(15);
      expect(result.summary).toContain("Syntax error at line 15");
      expect(result.canRetry).toBe(true);
    });

    it("classifies a bare SyntaxError as retryable", () => {
      const result = classifyScriptError("SyntaxError: invalid syntax");

      expect(result.type).toBe("syntax_error");
      expect(result.canRetry).toBe(true);
      expect(result.line).toBeUndefined();
    });

    it("extracts line number from SyntaxError in stderr with indent", () => {
      const result = classifyScriptError(
        "  File \"/tmp/test.py\", line 7, in <module>\n" +
        "    x = 1/\n" +
        "  SyntaxError: unexpected EOF while parsing"
      );

      expect(result.type).toBe("syntax_error");
      expect(result.line).toBe(7);
      expect(result.canRetry).toBe(true);
    });
  });

  // ── ModuleNotFoundError ────────────────────────────────────────────

  describe("ModuleNotFoundError", () => {
    it("classifies ModuleNotFoundError with module name", () => {
      const result = classifyScriptError(
        "ModuleNotFoundError: No module named 'pandas'"
      );

      expect(result.type).toBe("module_not_found");
      expect(result.summary).toBe("Missing Python module: pandas");
      expect(result.canRetry).toBe(true);
    });

    it("classifies ModuleNotFoundError with double-quoted module name", () => {
      const result = classifyScriptError(
        'ModuleNotFoundError: No module named "numpy"'
      );

      expect(result.type).toBe("module_not_found");
      expect(result.summary).toBe("Missing Python module: numpy");
      expect(result.canRetry).toBe(true);
    });

    it("classifies ModuleNotFoundError in a traceback", () => {
      const result = classifyScriptError(
        '  File "C:\\script.py", line 1, in <module>\n' +
        "ModuleNotFoundError: No module named 'requests'"
      );

      expect(result.type).toBe("module_not_found");
      expect(result.summary).toBe("Missing Python module: requests");
      expect(result.canRetry).toBe(true);
    });
  });

  // ── ImportError ────────────────────────────────────────────────────

  describe("ImportError", () => {
    it("classifies ImportError with module name", () => {
      const result = classifyScriptError(
        "ImportError: No module named 'tkinter'"
      );

      expect(result.type).toBe("import_error");
      expect(result.summary).toBe("Import failed for: tkinter");
      expect(result.canRetry).toBe(true);
    });

    it("classifies ImportError with 'cannot import name'", () => {
      const result = classifyScriptError(
        "ImportError: cannot import name 'SomeClass' from 'mymodule'"
      );

      expect(result.type).toBe("import_error");
      expect(result.summary).toBe("Import failed for: SomeClass");
      expect(result.canRetry).toBe(true);
    });

    it("classifies ImportError without module name", () => {
      const result = classifyScriptError(
        "ImportError: Failed to import module"
      );

      expect(result.type).toBe("import_error");
      expect(result.summary).toBe("Failed to import a Python module");
      expect(result.canRetry).toBe(true);
    });
  });

  // ── FileNotFoundError ──────────────────────────────────────────────

  describe("FileNotFoundError", () => {
    it("classifies FileNotFoundError with file path", () => {
      const result = classifyScriptError(
        "FileNotFoundError: [Errno 2] No such file or directory: 'C:\\\\data\\\\input.csv'"
      );

      expect(result.type).toBe("file_not_found");
      expect(result.summary).toContain("File not found");
      expect(result.summary).toContain("input.csv");
      expect(result.canRetry).toBe(true);
    });

    it("classifies FileNotFoundError with double-quoted path", () => {
      const result = classifyScriptError(
        'FileNotFoundError: [Errno 2] No such file or directory: "/data/input.csv"'
      );

      expect(result.type).toBe("file_not_found");
      expect(result.summary).toContain("/data/input.csv");
      expect(result.canRetry).toBe(true);
    });

    it("classifies FileNotFoundError without extracted path", () => {
      const result = classifyScriptError(
        "FileNotFoundError: The system cannot find the file specified"
      );

      expect(result.type).toBe("file_not_found");
      expect(result.summary).toBe("A required file was not found");
      expect(result.canRetry).toBe(true);
    });
  });

  // ── PermissionError ────────────────────────────────────────────────

  describe("PermissionError", () => {
    it("classifies PermissionError as non-retryable", () => {
      const result = classifyScriptError(
        "PermissionError: [Errno 13] Permission denied: 'C:\\\\protected\\\\file.txt'"
      );

      expect(result.type).toBe("permission_error");
      expect(result.summary).toContain("Permission denied");
      expect(result.canRetry).toBe(false);
    });

    it("classifies EACCES error as permission_error", () => {
      const result = classifyScriptError(
        "[Errno 13] EACCES: Permission denied"
      );

      expect(result.type).toBe("permission_error");
      expect(result.canRetry).toBe(false);
    });

    it("classifies EPERM error as permission_error", () => {
      const result = classifyScriptError(
        "EPERM: Operation not permitted"
      );

      expect(result.type).toBe("permission_error");
      expect(result.canRetry).toBe(false);
    });
  });

  // ── Path Validation Errors ─────────────────────────────────────────

  describe("path validation errors", () => {
    it("classifies Chinese path not found message", () => {
      const result = classifyScriptError(
        "路径不存在：C:\\workspace\\missing_folder"
      );

      expect(result.type).toBe("path_error");
      expect(result.canRetry).toBe(true);
    });

    it("classifies 'path not found' message", () => {
      const result = classifyScriptError(
        "path not found: /workspace/missing_file.txt"
      );

      expect(result.type).toBe("path_error");
      expect(result.canRetry).toBe(true);
    });

    it("classifies 'invalid path' message", () => {
      const result = classifyScriptError(
        "invalid path: /workspace/bad||path"
      );

      expect(result.type).toBe("path_error");
      expect(result.canRetry).toBe(true);
    });

    it("classifies 'the system cannot find' message", () => {
      const result = classifyScriptError(
        "the system cannot find the path specified"
      );

      expect(result.type).toBe("path_error");
      expect(result.canRetry).toBe(true);
    });
  });

  // ── Unknown Error Fallback ─────────────────────────────────────────

  describe("unknown error fallback", () => {
    it("classifies generic error as unknown and non-retryable", () => {
      const result = classifyScriptError(
        "Something went wrong during execution"
      );

      expect(result.type).toBe("unknown_error");
      expect(result.summary).toBe("An unexpected error occurred");
      expect(result.canRetry).toBe(false);
    });

    it("classifies a long unknown error with truncation", () => {
      const longError = "x".repeat(1000);
      const result = classifyScriptError(longError);

      expect(result.type).toBe("unknown_error");
      expect(result.detail.length).toBeLessThanOrEqual(503); // 500 + "..."
      expect(result.detail).toContain("...");
      expect(result.canRetry).toBe(false);
    });

    it("classifies empty string as unknown", () => {
      const result = classifyScriptError("");

      expect(result.type).toBe("unknown_error");
      expect(result.summary).toBe("No error information available");
      expect(result.canRetry).toBe(false);
    });

    it("classifies null input as unknown", () => {
      const result = classifyScriptError(null);

      expect(result.type).toBe("unknown_error");
      expect(result.summary).toBe("No error information available");
      expect(result.canRetry).toBe(false);
    });

    it("classifies undefined input as unknown", () => {
      const result = classifyScriptError(undefined);

      expect(result.type).toBe("unknown_error");
      expect(result.summary).toBe("No error information available");
      expect(result.canRetry).toBe(false);
    });
  });

  // ── Real-world stderr examples ─────────────────────────────────────

  describe("real-world stderr examples", () => {
    it("classifies a full Python traceback with SyntaxError", () => {
      const stderr =
        'Traceback (most recent call last):\n' +
        '  File "C:\\Users\\user\\script.py", line 23, in <module>\n' +
        '    exec(code, globals)\n' +
        '  File "<string>", line 5, in <module>\n' +
        '    result = x + \n' +
        'SyntaxError: invalid syntax';

      const result = classifyScriptError(stderr);

      expect(result.type).toBe("syntax_error");
      // Should pick up the first `line NNN` from the traceback = File "C:\\Users\\user\\script.py", line 23
      expect(result.line).toBe(23);
      expect(result.canRetry).toBe(true);
    });

    it("classifies a full Python traceback with ModuleNotFoundError", () => {
      const stderr =
        'Traceback (most recent call last):\n' +
        '  File "C:\\script.py", line 1, in <module>\n' +
        '    import nonexistent_module\n' +
        'ModuleNotFoundError: No module named \'nonexistent_module\'';

      const result = classifyScriptError(stderr);

      expect(result.type).toBe("module_not_found");
      expect(result.summary).toBe("Missing Python module: nonexistent_module");
      expect(result.canRetry).toBe(true);
    });

    it("classifies a PermissionError from file write", () => {
      const stderr =
        'Traceback (most recent call last):\n' +
        '  File "C:\\script.py", line 10, in <module>\n' +
        '    with open("C:\\protected\\output.txt", "w") as f:\n' +
        'PermissionError: [Errno 13] Permission denied';

      const result = classifyScriptError(stderr);

      expect(result.type).toBe("permission_error");
      expect(result.canRetry).toBe(false);
    });
  });
});