package config

import (
	"bytes"
	"fmt"
	"strings"
	"testing"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"websiteApi/internal/repository/models"
)

type bufferWriter struct{ buf *bytes.Buffer }

func (w bufferWriter) Printf(format string, args ...interface{}) {
	fmt.Fprintf(w.buf, format+"\n", args...)
}

// A dry-run session builds the SQL and passes it to the logger without a database
// (no default transaction, which would open a connection).
func dryRunDB(t *testing.T, l logger.Interface) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(postgres.Open("host=localhost user=test dbname=test sslmode=disable"), &gorm.Config{
		DryRun:                 true,
		DisableAutomaticPing:   true,
		SkipDefaultTransaction: true,
		Logger:                 l,
	})
	if err != nil {
		t.Fatalf("open dry-run db: %v", err)
	}
	return db
}

func TestDBLoggerLeavesValuesOutOfLoggedSQL(t *testing.T) {
	// Arrange: Info level, so the logger prints every statement it is given
	var buf bytes.Buffer
	db := dryRunDB(t, newDBLogger(bufferWriter{&buf}, logger.Info))
	answer := models.Uninstall{
		ExtensionName: "Test extension",
		Reason:        "other",
		Contact:       "someone@example.com",
		Message:       "private message text",
	}

	// Act
	db.Create(&answer)

	// Assert
	out := buf.String()
	if !strings.Contains(out, "INSERT INTO") {
		t.Fatalf("expected the statement to be logged, got %q", out)
	}
	for _, value := range []string{"someone@example.com", "private message text"} {
		if strings.Contains(out, value) {
			t.Errorf("log contains %q: %s", value, out)
		}
	}
}

func TestDBLoggerSkipsFastQueriesAtDefaultLevel(t *testing.T) {
	// Arrange
	var buf bytes.Buffer
	db := dryRunDB(t, newDBLogger(bufferWriter{&buf}, logger.Warn))

	// Act
	db.Create(&models.Uninstall{ExtensionName: "Test extension", Reason: "other"})

	// Assert
	if buf.Len() != 0 {
		t.Errorf("expected no log for a fast query, got %q", buf.String())
	}
}
