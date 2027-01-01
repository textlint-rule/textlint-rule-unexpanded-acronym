// LICENSE : MIT
"use strict";
const isCapitalized = require("is-capitalized");
const includes = require("array-includes");
import AcronymCreator from "./AcronymCreator";
import { isAllCapitals, expandWordsToAcronym } from "./word-utils";
const defaultOptions = {
    min_acronym_len: 3,
    max_acronym_len: 5,
    ignore_acronyms: [],
    acronymJoiningWords: ["of", "the", "for", "in", "and", "or", "&"],
};

/*
Step

1. Record the first occurrence of each acronym in `acronymLocations`
2. Collect original words of Acronym => `expandedAcronymList`
3. Report each acronym that was not expanded anywhere in the document
 */
module.exports = function (context, options = {}) {
    const minAcronymLength = options.min_acronym_len || defaultOptions.min_acronym_len;
    const maxAcronymLength = options.max_acronym_len || defaultOptions.max_acronym_len;
    const ignoreAcronymList = options.ignore_acronyms || defaultOptions.ignore_acronyms;
    const acronymJoiningWords = options.acronymJoiningWords || defaultOptions.acronymJoiningWords;
    const { Syntax, RuleError, report, getSource } = context;
    const acronymLocations = new Map();
    // original words in document
    const expandedAcronymList = [];
    const isWordSatisfy = (word) => {
        if (word.length < minAcronymLength) {
            return false;
        } else if (word.length > maxAcronymLength) {
            return false;
        }
        return true;
    };
    return {
        [Syntax.Str](node) {
            const text = getSource(node);
            const words = text.split(/\b/);
            const acronymCreator = new AcronymCreator();
            let offset = 0;
            words.forEach((word) => {
                const index = offset;
                offset += word.length;
                if (word.trim().length === 0) {
                    return;
                }
                if (isAllCapitals(word)) {
                    // collect Acronym
                    var isOk = isWordSatisfy(word) && !includes(ignoreAcronymList, word);
                    if (isOk && !acronymLocations.has(word)) {
                        acronymLocations.set(word, { node, index });
                    }
                } else if (isCapitalized(word)) {
                    // Add temporarySequence
                    // => add temp [Aword, Bword, Cword] = ABC
                    acronymCreator.addWord(word);
                } else if (
                    !includes(acronymJoiningWords, word) && // ignore of and...
                    acronymCreator.canExtractAcronym()
                ) {
                    // Create Acronym
                    var acronyms = acronymCreator.extractAcronym();
                    acronyms.forEach((acronym) => {
                        if (isWordSatisfy(acronym)) {
                            expandedAcronymList.push(acronym);
                        }
                    });
                }
            });
            if (acronymCreator.canExtractAcronym()) {
                // Create Acronym
                var acronyms = acronymCreator.extractAcronym();
                acronyms.forEach((acronym) => {
                    if (isWordSatisfy(acronym)) {
                        expandedAcronymList.push(acronym);
                    }
                });
            }
        },
        [Syntax.Document + ":exit"]() {
            acronymLocations.forEach(({ node, index }, acronym) => {
                // not found acronym in document
                if (!includes(expandedAcronymList, acronym)) {
                    report(
                        node,
                        new RuleError(`"${acronym}" is unexpanded acronym. What does "${acronym}" stand for?`, {
                            index,
                        })
                    );
                }
            });
        },
    };
};
