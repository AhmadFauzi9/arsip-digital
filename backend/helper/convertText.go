package helper

import "strings"

func CapitalizeWords(s string) string {
	s = strings.ToLower(s)
	words := strings.Fields(s)
	for i, word := range words {
		if len(word) > 0 {
			words[i] = strings.ToUpper(string(word[0])) + word[1:]
		}
	}
	return strings.Join(words, " ")
}

func NormalizeKeterangan(s string) string {
	if strings.TrimSpace(s) == "" {
		return "-"
	}
	return s
}
