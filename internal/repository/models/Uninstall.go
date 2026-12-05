package models

import "time"

type Uninstall struct {
	ID            int        `gorm:"primaryKey;autoIncrement" json:"-"`
	ExtensionName string     `gorm:"type:varchar(255);not null" json:"extension_name"`
	Reason        string     `gorm:"type:varchar(255);not null" json:"reason"`
	ReasonCode    string     `gorm:"type:varchar(40);not null;default:''" json:"reason_code"`
	Version       string     `gorm:"type:varchar(20);not null;default:''" json:"version"`
	Browser       string     `gorm:"type:varchar(10);not null;default:''" json:"browser"`
	Lang          string     `gorm:"type:varchar(20);not null;default:''" json:"lang"`
	Installed     string     `gorm:"type:varchar(10);not null;default:''" json:"installed"`
	Contact       string     `gorm:"type:varchar(255)" json:"contact"`
	CreatedAt     time.Time  `gorm:"autoCreateTime" json:"-"`
	EditedAt      *time.Time `gorm:"column:edited_at" json:"edited_at"`
	EditToken     string     `gorm:"type:varchar(64);not null;default:''" json:"-"`
	Message       string     `gorm:"type:text" json:"message"`
}
