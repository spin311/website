package models

import "time"

// UninstallOpen counts one opening of the uninstall page. It holds no answer
// and no IP address.
type UninstallOpen struct {
	ID            int       `gorm:"primaryKey;autoIncrement" json:"-"`
	ExtensionName string    `gorm:"type:varchar(255);not null" json:"extension_name"`
	Version       string    `gorm:"type:varchar(20);not null;default:''" json:"version"`
	Browser       string    `gorm:"type:varchar(10);not null;default:''" json:"browser"`
	Lang          string    `gorm:"type:varchar(20);not null;default:''" json:"lang"`
	Installed     string    `gorm:"type:varchar(10);not null;default:''" json:"installed"`
	CreatedAt     time.Time `gorm:"autoCreateTime" json:"-"`
}
