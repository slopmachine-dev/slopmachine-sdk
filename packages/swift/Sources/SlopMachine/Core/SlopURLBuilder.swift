import Foundation
import os

/// Default production Cloud Functions base URL for Slop Machine rendering endpoints.
internal let defaultSlopMachineAPIURL = "https://us-central1-slopmachine-12bfb.cloudfunctions.net"

/// Default production web API base URL for authenticated Slop Machine endpoints (such as `rateResult`).
internal let defaultSlopMachineWebBaseURL = "https://slopmachine.dev"

// Thread-safe tracker for one-time warnings when bucket-only options are passed with `pipelineId`.
private final class WarnedPipelineOptionsTracker: @unchecked Sendable {
    static let shared = WarnedPipelineOptionsTracker()
    private let lock = NSLock()
    private var warnedKeys = Set<String>()
    private let logger = Logger(subsystem: "dev.slopmachine.sdk", category: "SlopURLBuilder")

    func warnOnceIfNeeded(key: String, isSet: Bool) {
        guard isSet else { return }
        let shouldWarn: Bool = lock.withLock {
            if warnedKeys.contains(key) {
                return false
            }
            warnedKeys.insert(key)
            return true
        }
        if shouldWarn {
            logger.warning(
                "[slopmachine] \"\(key, privacy: .public)\" is only supported for buckets (bucketId) and is ignored when pipelineId is set."
            )
        }
    }
}

/// Resolves the target endpoint URL for a given Cloud Function name.
internal func resolveSlopEndpoint(_ name: String, baseUrl: String?) -> String {
    if let baseUrl, !baseUrl.isEmpty {
        return baseUrl
    }
    return "\(defaultSlopMachineAPIURL)/\(name)"
}

/// Encodes a string using the exact WHATWG `URLSearchParams` (`application/x-www-form-urlencoded`) rules
/// so generated URLs match `@slopmachine/core` byte-for-byte.
internal func encodeURLSearchParam(_ value: String) -> String {
    var output = String()
    output.reserveCapacity(value.utf8.count)
    for byte in value.utf8 {
        switch byte {
        case 0x20: // space -> '+'
            output.append("+")
        case 0x2A, 0x2D, 0x2E, 0x5F, // '*', '-', '.', '_'
             0x30...0x39, // '0'-'9'
             0x41...0x5A, // 'A'-'Z'
             0x61...0x7A: // 'a'-'z'
            output.append(Character(UnicodeScalar(byte)))
        default:
            output.append(String(format: "%%%02X", byte))
        }
    }
    return output
}

/// Escapes a Swift `String` as a JSON string literal matching `JSON.stringify` (without escaping `/`).
internal func encodeJSONStringLiteral(_ string: String) -> String {
    var result = "\""
    result.reserveCapacity(string.count + 2)
    for scalar in string.unicodeScalars {
        switch scalar.value {
        case 0x22: result.append("\\\"")
        case 0x5C: result.append("\\\\")
        case 0x08: result.append("\\b")
        case 0x0C: result.append("\\f")
        case 0x0A: result.append("\\n")
        case 0x0D: result.append("\\r")
        case 0x09: result.append("\\t")
        case 0x00...0x1F:
            result.append(String(format: "\\u%04x", scalar.value))
        default:
            result.unicodeScalars.append(scalar)
        }
    }
    result.append("\"")
    return result
}

/// Formats a `Double` exactly like JavaScript's `Number.prototype.toString()` / `String(number)`
/// (ECMAScript `Number::toString` with radix 10).
///
/// Swift's `description` already produces the shortest digit string that round-trips, which is the
/// same digit selection JavaScript uses; only the layout differs (`1e-07` vs `1e-7`, `1e-05` vs
/// `0.00001`, `1e+16` vs `10000000000000000`, `1.0` vs `1`). This re-lays those digits out with the
/// ECMAScript rules: fixed notation when `1e-6 <= |x| < 1e21`, exponent notation otherwise.
internal func formatJSNumber(_ double: Double) -> String {
    if double.isNaN { return "NaN" }
    if double.isInfinite { return double < 0 ? "-Infinity" : "Infinity" }
    if double == 0 { return "0" } // covers -0, which JS prints as "0"

    // Split Swift's shortest round-trip representation into significant digits and exponent.
    let text = double.magnitude.description
    let mantissa: Substring
    var exponent = 0
    if let eIndex = text.firstIndex(where: { $0 == "e" || $0 == "E" }) {
        mantissa = text[..<eIndex]
        exponent = Int(text[text.index(after: eIndex)...]) ?? 0
    } else {
        mantissa = Substring(text)
    }
    let integerPart: Substring
    let fractionPart: Substring
    if let dot = mantissa.firstIndex(of: ".") {
        integerPart = mantissa[..<dot]
        fractionPart = mantissa[mantissa.index(after: dot)...]
    } else {
        integerPart = mantissa
        fractionPart = ""
    }
    var digits = Array(integerPart) + Array(fractionPart)
    // Decimal point position relative to `digits`: value = 0.digits * 10^n.
    var n = integerPart.count + exponent
    while let first = digits.first, first == "0" {
        digits.removeFirst()
        n -= 1
    }
    while let last = digits.last, last == "0" {
        digits.removeLast()
    }
    let k = digits.count
    let sign = double < 0 ? "-" : ""
    let digitString = String(digits)

    if k <= n && n <= 21 {
        return sign + digitString + String(repeating: "0", count: n - k)
    }
    if 0 < n && n <= 21 {
        return sign + String(digits[..<n]) + "." + String(digits[n...])
    }
    if -6 < n && n <= 0 {
        return sign + "0." + String(repeating: "0", count: -n) + digitString
    }
    let e = n - 1
    let exponentString = (e >= 0 ? "+" : "-") + String(abs(e))
    if k == 1 {
        return sign + digitString + "e" + exponentString
    }
    return sign + String(digits[0]) + "." + String(digits[1...]) + "e" + exponentString
}

/// Serializes a `Double` exactly like `JSON.stringify` (non-finite values become `null`).
internal func serializeNumber(_ double: Double) -> String {
    guard double.isFinite else { return "null" }
    return formatJSNumber(double)
}

internal func serializeVariableValue(_ value: SlopVariableValue) -> String {
    switch value {
    case .string(let s):
        return encodeJSONStringLiteral(s)
    case .int(let i):
        return String(i)
    case .double(let d):
        return serializeNumber(d)
    case .null:
        return "null"
    }
}

/// Orders object entries the way `canonicalJson` in `@slopmachine/core` does before
/// `JSON.stringify`: keys sorted by UTF-16 code units (JavaScript's default `sort()`), then
/// integer-like keys moved first in ascending numeric order, as JavaScript objects enumerate them.
/// The order callers write keys in therefore never changes a URL.
internal func canonicalJSONOrder<T>(_ entries: [T], key: (T) -> String) -> [T] {
    let sorted = entries.sorted { key($0).utf16.lexicographicallyPrecedes(key($1).utf16) }
    return jsPropertyOrder(sorted, key: key)
}

internal func serializeVariables(_ variables: SlopVariables) -> String? {
    guard !variables.entries.isEmpty else { return nil }
    let parts = canonicalJSONOrder(variables.entries, key: \.key).map { entry in
        "\(encodeJSONStringLiteral(entry.key)):\(serializeVariableValue(entry.value))"
    }
    return "{\(parts.joined(separator: ","))}"
}

/// Serializes a JSON value exactly like `JSON.stringify`. With `canonical`, object keys are
/// written in `canonicalJSONOrder` at every depth (used for URL parameters); otherwise they keep
/// their insertion order (used for request bodies).
internal func serializeJSONValue(_ value: SlopJSONValue, canonical: Bool = false) -> String {
    switch value {
    case .string(let s):
        return encodeJSONStringLiteral(s)
    case .int(let i):
        return String(i)
    case .double(let d):
        return serializeNumber(d)
    case .bool(let b):
        return b ? "true" : "false"
    case .array(let items):
        return "[\(items.map { serializeJSONValue($0, canonical: canonical) }.joined(separator: ","))]"
    case .object(let obj):
        let entries = canonical ? canonicalJSONOrder(obj.entries, key: \.key) : obj.entries
        let parts = entries.map { entry in
            "\(encodeJSONStringLiteral(entry.key)):\(serializeJSONValue(entry.value, canonical: canonical))"
        }
        return "{\(parts.joined(separator: ","))}"
    case .null:
        return "null"
    }
}

internal func serializeMetadata(_ metadata: SlopMetadata) -> String? {
    guard !metadata.entries.isEmpty else { return nil }
    return serializeJSONValue(.object(metadata), canonical: true)
}

internal func serializeAttachments(_ attachments: [String]) -> String? {
    guard !attachments.isEmpty else { return nil }
    return "[\(attachments.map(encodeJSONStringLiteral).joined(separator: ","))]"
}

// Directive objects are emitted with their keys in sorted order, matching
// `canonicalJson` in @slopmachine/core (see `canonicalJSONOrder`). Keep each
// serializer's keys alphabetical.

private func serializeColorDirective(_ color: ImageColorDirective) -> String {
    var parts: [String] = ["\"hex\":\(encodeJSONStringLiteral(color.hex))"]
    if let name = color.name {
        parts.append("\"name\":\(encodeJSONStringLiteral(name))")
    }
    if let role = color.role {
        parts.append("\"role\":\(encodeJSONStringLiteral(role))")
    }
    return "{\(parts.joined(separator: ","))}"
}

internal func serializeColorDirectives(_ colors: [ImageColorDirective]) -> String? {
    guard !colors.isEmpty else { return nil }
    return "[\(colors.map(serializeColorDirective).joined(separator: ","))]"
}

private func serializeFontDirective(_ font: ImageFontDirective) -> String {
    var parts: [String] = ["\"family\":\(encodeJSONStringLiteral(font.family))"]
    if let role = font.role {
        parts.append("\"role\":\(encodeJSONStringLiteral(role))")
    }
    if let style = font.style {
        parts.append("\"style\":\(encodeJSONStringLiteral(style.rawValue))")
    }
    if let weight = font.weight {
        switch weight {
        case .int(let intVal):
            parts.append("\"weight\":\(intVal)")
        case .string(let strVal):
            parts.append("\"weight\":\(encodeJSONStringLiteral(strVal))")
        }
    }
    return "{\(parts.joined(separator: ","))}"
}

internal func serializeFontDirectives(_ fonts: [ImageFontDirective]) -> String? {
    guard !fonts.isEmpty else { return nil }
    return "[\(fonts.map(serializeFontDirective).joined(separator: ","))]"
}

internal func serializeBrandKit(_ brandKit: ImageBrandKitDirective) -> String? {
    var parts: [String] = []
    if let colors = brandKit.colors {
        parts.append("\"colors\":[\(colors.map(serializeColorDirective).joined(separator: ","))]")
    }
    if let fonts = brandKit.fonts {
        parts.append("\"fonts\":[\(fonts.map(serializeFontDirective).joined(separator: ","))]")
    }
    if let name = brandKit.name {
        parts.append("\"name\":\(encodeJSONStringLiteral(name))")
    }
    if let rules = brandKit.rules {
        parts.append("\"rules\":[\(rules.map(encodeJSONStringLiteral).joined(separator: ","))]")
    }
    guard !parts.isEmpty else { return nil }
    return "{\(parts.joined(separator: ","))}"
}

internal enum SlopQueryValue {
    case string(String?)
    case int(Int?)
    case bool(Bool?)
    case rawJSON(String?)
}

/// Serializes query parameters in exact entry order, skipping empty values (`nil`, `false`, `""`, `0`,
/// and empty objects/arrays) to match `toQuery` in `@slopmachine/core`.
internal func buildQueryString(_ entries: [(String, SlopQueryValue)]) -> String {
    var pairs: [String] = []
    pairs.reserveCapacity(entries.count)

    for (key, queryValue) in entries {
        let serializedValue: String?
        switch queryValue {
        case .string(let s):
            if let s, !s.isEmpty {
                serializedValue = s
            } else {
                serializedValue = nil
            }
        case .int(let i):
            if let i, i != 0 {
                serializedValue = String(i)
            } else {
                serializedValue = nil
            }
        case .bool(let b):
            if let b, b == true {
                serializedValue = "true"
            } else {
                serializedValue = nil
            }
        case .rawJSON(let json):
            if let json, !json.isEmpty {
                serializedValue = json
            } else {
                serializedValue = nil
            }
        }

        if let value = serializedValue {
            pairs.append("\(encodeURLSearchParam(key))=\(encodeURLSearchParam(value))")
        }
    }

    return pairs.joined(separator: "&")
}

private func buildPipelineComponentQuery(
    pipelineId: String,
    mode: String,
    siloId: String?,
    prompt: String?,
    resultId: String?,
    variables: SlopVariables?,
    metadata: SlopMetadata?
) -> String {
    buildQueryString([
        ("pipelineId", .string(pipelineId)),
        (mode, .bool(true)),
        ("siloId", .string(siloId)),
        ("prompt", .string(prompt)),
        ("resultId", .string(resultId)),
        ("variables", .rawJSON(variables.flatMap(serializeVariables))),
        ("metadata", .rawJSON(metadata.flatMap(serializeMetadata))),
    ])
}

/// Interpolates `{variable}` placeholders in a prompt string using the supplied `SlopVariables`.
///
/// Treats variable keys and replacement values literally without regular expression metacharacter expansion.
/// Placeholders with `.null` or missing values are left unchanged.
///
/// - Parameters:
///   - prompt: Prompt template string containing `{key}` placeholders.
///   - variables: Optional variables collection.
/// - Returns: The interpolated prompt string, or `""` if `prompt` is `nil` or empty.
public func interpolatePrompt(_ prompt: String?, variables: SlopVariables? = nil) -> String {
    guard let prompt, !prompt.isEmpty else { return "" }
    guard let variables, !variables.isEmpty else { return prompt }

    var text = prompt
    for entry in variables.entries {
        if let replacement = entry.value.stringValue {
            text = text.components(separatedBy: "{\(entry.key)}").joined(separator: replacement)
        }
    }
    return text
}

/// Interpolates `{variable}` placeholders in a prompt string using a standard Swift dictionary.
public func interpolatePrompt(_ prompt: String?, variables: [String: SlopVariableValue]?) -> String {
    interpolatePrompt(prompt, variables: variables.map(SlopVariables.init))
}

/// Builds a URL string to render or retrieve an image from Slop Machine.
///
/// Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
///
/// - Parameter options: Configuration options for the image generation.
/// - Returns: The constructed URL string, byte-for-byte identical to `@slopmachine/core`.
public func buildImageUrlString(_ options: SlopImageOptions) -> String {
    if let pipelineId = options.pipelineId, !pipelineId.isEmpty {
        let tracker = WarnedPipelineOptionsTracker.shared
        tracker.warnOnceIfNeeded(key: "model", isSet: options.model != nil && !(options.model?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "version", isSet: options.version != nil && options.version != 0)
        tracker.warnOnceIfNeeded(key: "original", isSet: options.original == true)
        tracker.warnOnceIfNeeded(key: "attachments", isSet: !(options.attachments?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "imageSize", isSet: options.imageSize != nil)
        tracker.warnOnceIfNeeded(key: "background", isSet: options.background != nil)
        tracker.warnOnceIfNeeded(key: "thinkingLevel", isSet: options.thinkingLevel != nil)
        tracker.warnOnceIfNeeded(key: "googleSearch", isSet: options.googleSearch == true)
        tracker.warnOnceIfNeeded(key: "colors", isSet: !(options.colors?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "fonts", isSet: !(options.fonts?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "brandKit", isSet: options.brandKit.map { !$0.isEmpty } ?? false)

        let query = buildPipelineComponentQuery(
            pipelineId: pipelineId,
            mode: "redirect",
            siloId: options.siloId,
            prompt: options.prompt,
            resultId: options.resultId,
            variables: options.variables,
            metadata: options.metadata
        )
        return "\(resolveSlopEndpoint("renderPipeline", baseUrl: options.baseUrl))?\(query)"
    }

    let query: String
    if let resultId = options.resultId, !resultId.isEmpty {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("resultId", .string(resultId)),
        ])
    } else {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("aspectRatio", .string(options.aspectRatio.rawValue)),
            ("model", .string(options.model)),
            ("version", .int(options.version)),
            ("original", .bool(options.original)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
            ("imageSize", .string(options.imageSize?.rawValue)),
            ("background", .string(options.background?.rawValue)),
            ("thinkingLevel", .string(options.thinkingLevel?.rawValue)),
            ("googleSearch", .bool(options.googleSearch)),
            ("colors", .rawJSON(options.colors.flatMap(serializeColorDirectives))),
            ("fonts", .rawJSON(options.fonts.flatMap(serializeFontDirectives))),
            ("brandKit", .rawJSON(options.brandKit.flatMap(serializeBrandKit))),
        ])
    }

    return "\(resolveSlopEndpoint("renderImage", baseUrl: options.baseUrl))?\(query)"
}

/// Builds a `URL` to render or retrieve an image from Slop Machine.
///
/// - Parameter options: Configuration options for the image generation.
/// - Returns: A `URL` targeting the `renderImage` or `renderPipeline` endpoint.
public func buildImageUrl(_ options: SlopImageOptions) -> URL {
    let urlString = buildImageUrlString(options)
    return URL(string: urlString) ?? URL(string: defaultSlopMachineAPIURL)!
}

/// Builds a URL string to render or stream an AI-generated video from Slop Machine.
///
/// Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
///
/// - Parameter options: Configuration options for the video generation.
/// - Returns: The constructed URL string, byte-for-byte identical to `@slopmachine/core`.
public func buildVideoUrlString(_ options: SlopVideoOptions) -> String {
    if let pipelineId = options.pipelineId, !pipelineId.isEmpty {
        let tracker = WarnedPipelineOptionsTracker.shared
        tracker.warnOnceIfNeeded(key: "version", isSet: options.version != nil && options.version != 0)
        tracker.warnOnceIfNeeded(key: "duration", isSet: options.duration != nil && options.duration != 0)
        tracker.warnOnceIfNeeded(key: "original", isSet: options.original == true)
        tracker.warnOnceIfNeeded(key: "attachments", isSet: !(options.attachments?.isEmpty ?? true))

        let query = buildPipelineComponentQuery(
            pipelineId: pipelineId,
            mode: "redirect",
            siloId: options.siloId,
            prompt: options.prompt,
            resultId: options.resultId,
            variables: options.variables,
            metadata: options.metadata
        )
        return "\(resolveSlopEndpoint("renderPipeline", baseUrl: options.baseUrl))?\(query)"
    }

    let query: String
    if let resultId = options.resultId, !resultId.isEmpty {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("resultId", .string(resultId)),
        ])
    } else {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("aspectRatio", .string(options.aspectRatio.rawValue)),
            ("version", .int(options.version)),
            ("duration", .int(options.duration)),
            ("original", .bool(options.original)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
        ])
    }

    return "\(resolveSlopEndpoint("renderVideo", baseUrl: options.baseUrl))?\(query)"
}

/// Builds a `URL` to render or stream an AI-generated video from Slop Machine.
///
/// - Parameter options: Configuration options for the video generation.
/// - Returns: A `URL` targeting the `renderVideo` or `renderPipeline` endpoint.
public func buildVideoUrl(_ options: SlopVideoOptions) -> URL {
    let urlString = buildVideoUrlString(options)
    return URL(string: urlString) ?? URL(string: defaultSlopMachineAPIURL)!
}

/// Builds a URL string to render or retrieve text from Slop Machine.
///
/// Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
///
/// - Parameter options: Configuration options for the text generation.
/// - Returns: The constructed URL string, byte-for-byte identical to `@slopmachine/core`.
public func buildTextUrlString(_ options: SlopTextOptions) -> String {
    if let pipelineId = options.pipelineId, !pipelineId.isEmpty {
        let tracker = WarnedPipelineOptionsTracker.shared
        tracker.warnOnceIfNeeded(key: "model", isSet: options.model != nil && !(options.model?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "version", isSet: options.version != nil && options.version != 0)
        tracker.warnOnceIfNeeded(key: "attachments", isSet: !(options.attachments?.isEmpty ?? true))

        let query = buildPipelineComponentQuery(
            pipelineId: pipelineId,
            mode: "sync",
            siloId: options.siloId,
            prompt: options.prompt,
            resultId: options.resultId,
            variables: options.variables,
            metadata: options.metadata
        )
        return "\(resolveSlopEndpoint("renderPipeline", baseUrl: options.baseUrl))?\(query)"
    }

    let query: String
    if let resultId = options.resultId, !resultId.isEmpty {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("resultId", .string(resultId)),
        ])
    } else {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("model", .string(options.model)),
            ("version", .int(options.version)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
        ])
    }

    return "\(resolveSlopEndpoint("renderText", baseUrl: options.baseUrl))?\(query)"
}

/// Builds a `URL` to render or retrieve text from Slop Machine.
///
/// - Parameter options: Configuration options for the text generation.
/// - Returns: A `URL` targeting the `renderText` or `renderPipeline` endpoint.
public func buildTextUrl(_ options: SlopTextOptions) -> URL {
    let urlString = buildTextUrlString(options)
    return URL(string: urlString) ?? URL(string: defaultSlopMachineAPIURL)!
}

/// Builds a URL string to render or stream audio (speech or music) from Slop Machine.
///
/// Supports both standard Buckets (via `bucketId`) and multi-step Pipelines (via `pipelineId`).
///
/// - Parameter options: Configuration options for the audio generation.
/// - Returns: The constructed URL string, byte-for-byte identical to `@slopmachine/core`.
public func buildAudioUrlString(_ options: SlopAudioOptions) -> String {
    if let pipelineId = options.pipelineId, !pipelineId.isEmpty {
        let tracker = WarnedPipelineOptionsTracker.shared
        tracker.warnOnceIfNeeded(key: "model", isSet: options.model != nil && !(options.model?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "original", isSet: options.original == true)
        tracker.warnOnceIfNeeded(key: "audioSubtype", isSet: options.audioSubtype != nil)
        tracker.warnOnceIfNeeded(key: "voice", isSet: options.voice != nil && !(options.voice?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "genre", isSet: options.genre != nil && !(options.genre?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "negativePrompt", isSet: options.negativePrompt != nil && !(options.negativePrompt?.isEmpty ?? true))

        let query = buildQueryString([
            ("pipelineId", .string(pipelineId)),
            ("redirect", .bool(true)),
            ("siloId", .string(options.siloId)),
            ("prompt", .string(options.prompt)),
            ("resultId", .string(options.resultId)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("version", .int(options.version)),
            ("duration", .int(options.duration)),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
        ])
        return "\(resolveSlopEndpoint("renderPipeline", baseUrl: options.baseUrl))?\(query)"
    }

    let query: String
    if let resultId = options.resultId, !resultId.isEmpty {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("resultId", .string(resultId)),
        ])
    } else {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("audioSubtype", .string(options.audioSubtype?.rawValue)),
            ("voice", .string(options.voice)),
            ("genre", .string(options.genre)),
            ("duration", .int(options.duration)),
            ("negativePrompt", .string(options.negativePrompt)),
            ("model", .string(options.model)),
            ("version", .int(options.version)),
            ("original", .bool(options.original)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
        ])
    }

    return "\(resolveSlopEndpoint("renderAudio", baseUrl: options.baseUrl))?\(query)"
}

/// Builds a `URL` to render or stream audio (speech or music) from Slop Machine.
///
/// - Parameter options: Configuration options for the audio generation.
/// - Returns: A `URL` targeting the `renderAudio` or `renderPipeline` endpoint.
public func buildAudioUrl(_ options: SlopAudioOptions) -> URL {
    let urlString = buildAudioUrlString(options)
    return URL(string: urlString) ?? URL(string: defaultSlopMachineAPIURL)!
}

/// Builds a URL string to render or retrieve a static vector or animated SVG from Slop Machine.
///
/// Supports both standard Buckets (via `bucketId`, routed to `renderVector`) and multi-step Pipelines (via `pipelineId`).
///
/// - Parameter options: Configuration options for the vector generation.
/// - Returns: The constructed URL string, byte-for-byte identical to `@slopmachine/core`.
public func buildVectorUrlString(_ options: SlopVectorOptions) -> String {
    if let pipelineId = options.pipelineId, !pipelineId.isEmpty {
        let tracker = WarnedPipelineOptionsTracker.shared
        tracker.warnOnceIfNeeded(key: "model", isSet: options.model != nil && !(options.model?.isEmpty ?? true))
        tracker.warnOnceIfNeeded(key: "original", isSet: options.original == true)

        let query = buildQueryString([
            ("pipelineId", .string(pipelineId)),
            ("redirect", .bool(true)),
            ("siloId", .string(options.siloId)),
            ("prompt", .string(options.prompt)),
            ("resultId", .string(options.resultId)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("version", .int(options.version)),
            ("aspectRatio", .string(options.aspectRatio?.rawValue)),
            ("duration", .int(options.duration)),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
        ])
        return "\(resolveSlopEndpoint("renderPipeline", baseUrl: options.baseUrl))?\(query)"
    }

    let query: String
    if let resultId = options.resultId, !resultId.isEmpty {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("resultId", .string(resultId)),
        ])
    } else {
        query = buildQueryString([
            ("bucketId", .string(options.bucketId)),
            ("aspectRatio", .string(options.aspectRatio?.rawValue)),
            ("duration", .int(options.duration)),
            ("model", .string(options.model)),
            ("version", .int(options.version)),
            ("original", .bool(options.original)),
            ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
            ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
            ("attachments", .rawJSON(options.attachments.flatMap(serializeAttachments))),
        ])
    }

    return "\(resolveSlopEndpoint("renderVector", baseUrl: options.baseUrl))?\(query)"
}

/// Builds a `URL` to render or retrieve a static vector or animated SVG from Slop Machine.
///
/// - Parameter options: Configuration options for the vector generation.
/// - Returns: A `URL` targeting the `renderVector` or `renderPipeline` endpoint.
public func buildVectorUrl(_ options: SlopVectorOptions) -> URL {
    let urlString = buildVectorUrlString(options)
    return URL(string: urlString) ?? URL(string: defaultSlopMachineAPIURL)!
}

/// Builds a URL string to execute or inspect a multi-step Pipeline from Slop Machine.
///
/// - Parameter options: Configuration options for the pipeline execution.
/// - Returns: The constructed URL string, byte-for-byte identical to `@slopmachine/core`.
public func buildPipelineUrlString(_ options: SlopPipelineOptions) -> String {
    let query = buildQueryString([
        ("pipelineId", .string(options.pipelineId)),
        ("siloId", .string(options.siloId)),
        ("prompt", .string(options.prompt)),
        ("resultId", .string(options.resultId)),
        // Always sent, including an explicit sync=false
        ("sync", .string(options.sync ? "true" : "false")),
        ("redirect", .bool(options.redirect)),
        ("variables", .rawJSON(options.variables.flatMap(serializeVariables))),
        ("metadata", .rawJSON(options.metadata.flatMap(serializeMetadata))),
    ])
    return "\(resolveSlopEndpoint("renderPipeline", baseUrl: options.baseUrl))?\(query)"
}

/// Builds a `URL` to execute or inspect a multi-step Pipeline from Slop Machine.
///
/// - Parameter options: Configuration options for the pipeline execution.
/// - Returns: A `URL` targeting the `renderPipeline` endpoint.
public func buildPipelineUrl(_ options: SlopPipelineOptions) -> URL {
    let urlString = buildPipelineUrlString(options)
    return URL(string: urlString) ?? URL(string: defaultSlopMachineAPIURL)!
}
