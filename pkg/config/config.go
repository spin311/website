package config

import (
	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	"log"
	"os"
	"sync"
	"time"
	"websiteApi/internal/repository/models"
)

var (
	dbInstance *gorm.DB
	dbOnce     sync.Once
	dbErr      error
)

func init() {
	// Only load .env file if not running in production
	if os.Getenv("RENDER") == "" {
		err := godotenv.Load()
		if err != nil {
			log.Println("No .env file found, proceeding with environment variables")
		}
	}
}

func initDB() {
	dsn := os.Getenv("DATABASE_URL")
	dbInstance, dbErr = gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: newDBLogger(log.New(os.Stdout, "\r\n", log.LstdFlags), logger.Warn),
	})
	if dbErr != nil {
		return
	}
	if err := dbInstance.AutoMigrate(&models.Uninstall{}, &models.UninstallOpen{}); err != nil {
		log.Printf("AutoMigrate error: %v", err)
	}
}

// slowQueryThreshold is above the ~300 ms every query takes from Railway, so the
// log shows only queries that are slow for this database.
const slowQueryThreshold = time.Second

// newDBLogger logs slow and failed queries without their values: uninstall answers hold
// contact emails and free-text messages, which must not end up in the platform's logs.
func newDBLogger(w logger.Writer, level logger.LogLevel) logger.Interface {
	return logger.New(w, logger.Config{
		SlowThreshold:             slowQueryThreshold,
		LogLevel:                  level,
		IgnoreRecordNotFoundError: true,
		ParameterizedQueries:      true,
		Colorful:                  false,
	})
}

func GetDB() (*gorm.DB, error) {
	dbOnce.Do(initDB)
	return dbInstance, dbErr
}

func GetEmailConfig() *models.EmailConfig {
	return &models.EmailConfig{
		APIKey:    os.Getenv("RESEND_API_KEY"),
		From:      os.Getenv("EMAIL_FROM"),
		Recipient: os.Getenv("EMAIL_RECIPIENT"),
	}
}

// newsletterConfirmURL is the website page whose button confirms a sign-up.
const newsletterConfirmURL = "https://svitspindler.com/free-games/email"

func GetNewsletterConfig() models.NewsletterConfig {
	confirmURL := os.Getenv("NEWSLETTER_CONFIRM_URL")
	if confirmURL == "" {
		confirmURL = newsletterConfirmURL
	}
	return models.NewsletterConfig{
		APIKey:          os.Getenv("NEWSLETTER_RESEND_KEY"),
		SegmentID:       os.Getenv("NEWSLETTER_SEGMENT_ID"),
		ProjectsTopicID: os.Getenv("NEWSLETTER_PROJECTS_TOPIC_ID"),
		From:            os.Getenv("NEWSLETTER_FROM"),
		ReplyTo:         os.Getenv("NEWSLETTER_REPLY_TO"),
		Secret:          os.Getenv("NEWSLETTER_SECRET"),
		ConfirmURL:      confirmURL,
	}
}

func GetGithubConfig() *models.GithubConfig {
	return &models.GithubConfig{
		AccessToken: os.Getenv("GITHUB_TOKEN"),
		Username:    os.Getenv("GITHUB_USERNAME"),
	}
}

func GetEnvString(s string) string {
	return os.Getenv(s)
}

func GetPort() string {
	port := os.Getenv("PORT")
	if port == "" {
		port = os.Getenv("SERVER_PORT")
	}
	return port
}
