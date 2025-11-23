package helper

import (
	"strings"
	"unicode"
)

// Karena NormalizeNama memanggilnya, ada baiknya tokenize juga dipindahkan.
// Ubah menjadi huruf kapital untuk diekspor
func Tokenize(str string) []string {
	return strings.FieldsFunc(str, func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsNumber(r)
	})
}